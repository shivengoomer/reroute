import { randomBytes, createHash } from "node:crypto";
import { OAuth2Client, CodeChallengeMethod } from "google-auth-library";
import { z } from "zod";
import { postLoginPath } from "@/frontend/safe-values";
import { database } from "./database";
import { hashSession, registerUser, parseCookieValue } from "./auth";
import { userSchema } from "./saas-contracts";
import { ServiceError } from "./http";

const STATE_COOKIE = "reroute_oauth_state";

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.APP_URL);
}

function googleClient() {
  if (!googleConfigured()) throw new ServiceError("Google sign-in is not configured.", 503);
  return new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, new URL("/api/auth/callback/google", process.env.APP_URL).toString());
}

export function oauthCookie(value: string, clear = false) {
  return `${STATE_COOKIE}=${value}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : 600}${process.env.APP_URL?.startsWith("https:") ? "; Secure" : ""}`;
}

export async function beginGoogleAuth(next: string | null, inviteEmail?: string) {
  const client = googleClient();
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  await (await database()).oauthStates.insertOne({
    _id: hashSession(state), nonce, verifier, next: postLoginPath(next), expiresAt: new Date(Date.now() + 600000),
    ...(inviteEmail ? { inviteEmail } : {}),
  });
  const url = client.generateAuthUrl({
    scope: ["openid", "email", "profile"], state, nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: CodeChallengeMethod.S256,
    ...(inviteEmail ? { prompt: "select_account" } : {}),
  });
  return { url, cookie: oauthCookie(state) };
}

export function validateGoogleIdentity(payload: unknown, nonce: string, inviteEmail?: string) {
  const identity = z.object({ sub: z.string().min(1), email: z.email(), email_verified: z.literal(true), nonce: z.literal(nonce), name: z.string().optional() }).parse(payload);
  const email = identity.email.toLowerCase();
  if (inviteEmail && email !== inviteEmail) throw new InviteGoogleError("wrong-account");
  return { ...identity, email };
}

export class InviteGoogleError extends Error {
  constructor(readonly reason: "wrong-account" | "use-password" | "retry") {
    super("Google sign-in could not finish for this invitation.");
  }
}

export async function finishGoogleAuth(request: Request) {
  const query = new URL(request.url).searchParams;
  const state = query.get("state");
  const cookie = parseCookieValue(request.headers.get("cookie"), STATE_COOKIE);
  if (!state || state.length > 200 || state !== cookie) {
    throw new ServiceError("Google sign-in was cancelled or expired. Try again.", 400);
  }
  const db = await database();
  const flow = await db.oauthStates.findOneAndDelete({ _id: hashSession(state), expiresAt: { $gt: new Date() } });
  if (!flow) throw new ServiceError("Google sign-in expired. Try again.", 400);
  try {
    const code = query.get("code");
    if (!code || code.length > 4096 || query.has("error")) throw new ServiceError("Google did not return a valid sign-in code.", 400);
    const client = googleClient();
    const { tokens } = await client.getToken({ code, codeVerifier: flow.verifier });
    if (!tokens.id_token) throw new ServiceError("Google did not verify the account.", 400);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    const identity = validateGoogleIdentity(ticket.getPayload(), flow.nonce, flow.inviteEmail);
    const { email } = identity;

    const bySubject = await db.users.findOne({ googleSub: identity.sub });
    if (bySubject) {
      if (flow.inviteEmail && bySubject.email !== flow.inviteEmail) throw new InviteGoogleError("wrong-account");
      return { user: userSchema.parse(bySubject), next: flow.next };
    }
    if (await db.users.findOne({ email })) {
      if (flow.inviteEmail) throw new InviteGoogleError("use-password");
      throw new ServiceError("This email already has a password account. Sign in with your password.", 409);
    }
    const name = (identity.name ?? email.split("@")[0]).slice(0, 80).trim();
    const user = await registerUser({
      name: name.length >= 2 ? name : "Coordinator",
      email,
      password: randomBytes(48).toString("base64url"),
      workspaceName: `${name || "My"} workspace`.slice(0, 80),
    }, identity.sub);
    return { user, next: flow.next };
  } catch (error) {
    if (flow.inviteEmail && !(error instanceof InviteGoogleError)) throw new InviteGoogleError("retry");
    throw error;
  }
}
