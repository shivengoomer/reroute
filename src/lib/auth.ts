import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { database, storageConfigured, type UserDoc } from "./database";
import { ServiceError } from "./http";
import { workspaceUser } from "./workspace-identity";
import { hasWorkspacePermission, type WorkspacePermission } from "./workspace-permissions";
import { loginEmailSchema, userSchema, type AppUser } from "./saas-contracts";
export const AUTH_COOKIE_NAME = "reroute_auth";
export const authRoleSchema = userSchema.shape.role;
export type AuthRole = z.infer<typeof authRoleSchema>;
export const authUserSchema = userSchema;
export type AuthUser = AppUser;
export const loginInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(loginEmailSchema),
    password: z.string().min(1).max(128),
  })
  .strict();
export const registerInputSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.email().trim().toLowerCase(),
    password: z.string().min(12, "Use at least 12 characters.").max(128),
    workspaceName: z.string().trim().min(2).max(80),
  })
  .strict();
export function hashSession(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export async function hashPassword(
  password: string,
  salt: string,
): Promise<string> {
  return new Promise((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key.toString("hex"))),
    ),
  );
}
export async function verifyPassword(
  password: string,
  salt: string,
  expected: string,
) {
  const actual = Buffer.from(await hashPassword(password, salt), "hex");
  const hash = Buffer.from(expected, "hex");
  return actual.length === hash.length && timingSafeEqual(actual, hash);
}
export async function limitAuth(request: Request, email: string) {
  const { rates } = await database();
  const bucket = Math.floor(Date.now() / 900000);
  const ip =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "local";
  for (const identity of [`email:${email}`, `ip:${ip}`]) {
    const key = hashSession(`auth:${identity}:${bucket}`);
    const counter = await rates.findOneAndUpdate(
      { _id: key },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date(Date.now() + 1800000) },
      },
      { upsert: true, returnDocument: "after" },
    );
    if ((counter?.count ?? 0) > (identity.startsWith("email:") ? 8 : 40))
      throw new ServiceError(
        "Too many sign-in attempts. Please try again in 15 minutes.",
        429,
      );
  }
}
export async function registerUser(
  input: z.infer<typeof registerInputSchema>,
  googleSubject?: string,
): Promise<AppUser> {
  const data = registerInputSchema.parse(input);
  const db = await database();
  const existing = await db.users.findOne({ email: data.email });
  if (existing)
    throw new ServiceError("An account with this email already exists.", 409);
  const now = new Date().toISOString(),
    id = randomUUID(),
    workspaceId = randomUUID(),
    salt = randomBytes(16).toString("hex");
  const user: UserDoc = {
    _id: id,
    id,
    name: data.name,
    email: data.email,
    role: "manager",
    workspaceId,
    salt,
    passwordHash: await hashPassword(data.password, salt),
    ...(googleSubject ? {googleSub:googleSubject} : {}),
    createdAt: now,
  };
  try {
    await db.users.insertOne(user);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000)
      throw new ServiceError("An account with this email already exists.", 409);
    throw error;
  }
  try {
    await db.workspaces.insertOne({
      _id: workspaceId,
      ownerId: id,
      createdAt: now,
      settings: {
        workspaceName: data.workspaceName,
        operatorName: data.name,
        timezone: "UTC",
        currency: "USD",
        defaultBudgetCents: 450000,
        defaultPenaltyCents: 150000,
      },
    });
  } catch (error) {
    await db.users.deleteOne({ _id: id });
    throw error;
  }
  await db.activity.insertOne({
    _id: randomUUID(),
    workspaceId,
    kind: "workspace_created",
    message: "Workspace created.",
    entityId: null,
    actor: data.name,
    createdAt: now,
  });
  return userSchema.parse(user);
}
export async function authenticateUser(
  email: string,
  password: string,
): Promise<AppUser | null> {
  const { users } = await database();
  const user = await users.findOne({ email: email.trim().toLowerCase() });
  if (!user) {
    await hashPassword(password, "nonexistent-account-constant-salt");
    return null;
  }
  return (await verifyPassword(password, user.salt, user.passwordHash))
    ? userSchema.parse(user)
    : null;
}
export async function createAuthSession(user: AppUser) {
  const token = randomBytes(32).toString("base64url");
  const { sessions } = await database();
  await sessions.insertOne({
    _id: hashSession(token),
    userId: user.id,
    workspaceId: user.workspaceId,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 7 * 86400000),
  });
  return token;
}
export function parseCookieValue(header: string | null, name: string) {
  const value = header
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
export async function getAuthUserFromRequest(
  request: Request,
): Promise<AppUser | null> {
  const token = parseCookieValue(
    request.headers.get("cookie"),
    AUTH_COOKIE_NAME,
  );
  if (!token || token.length > 200 || !storageConfigured()) return null;
  const { sessions, users } = await database();
  const session = await sessions.findOne({
    _id: hashSession(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  const user = await users.findOne({ _id: session.userId });
  return user ? workspaceUser(user, session.workspaceId) : null;
}
export async function requireUser(request: Request) {
  const user = await getAuthUserFromRequest(request);
  if (!user)
    throw new ServiceError("Sign in to save and manage your workspace.", 401);
  return user;
}
export function requirePermission(user: AppUser, action: WorkspacePermission) {
  if (!hasWorkspacePermission(user.role, action))
    throw new ServiceError("Your role does not allow this action.", 403);
}
export async function revokeSession(request: Request) {
  const token = parseCookieValue(
    request.headers.get("cookie"),
    AUTH_COOKIE_NAME,
  );
  if (token && storageConfigured())
    await (await database()).sessions.deleteOne({ _id: hashSession(token) });
}
export function buildAuthCookie(token: string, requestUrl: string) {
  return `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${new URL(requestUrl).protocol === "https:" || process.env.APP_URL?.startsWith("https://") ? "; Secure" : ""}`;
}
export function buildClearAuthCookie(requestUrl: string) {
  return `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${new URL(requestUrl).protocol === "https:" || process.env.APP_URL?.startsWith("https://") ? "; Secure" : ""}`;
}
