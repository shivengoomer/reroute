import { buildAuthCookie, createAuthSession, getAuthUserFromRequest, limitAuth, requireUser, revokeSession } from "@/lib/auth";
import { beginGoogleAuth, googleConfigured } from "@/lib/google-auth";
import { errorResponse, readJson, ServiceError } from "@/lib/http";
import { assertOrigin } from "@/lib/security";
import { acceptWorkspaceInvite, previewWorkspaceInvite } from "@/lib/workspace-access";
import { inviteActionSchema } from "@/lib/workspace-access-contracts";

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const input = inviteActionSchema.parse(await readJson(request));
    const preview = await previewWorkspaceInvite(input.token);
    const headers = { "Cache-Control": "no-store" };
    if (input.action === "inspect") return Response.json(preview, { headers });
    if (input.action === "google") {
      if (!googleConfigured()) throw new ServiceError("Google sign-in is unavailable. Use email to join.", 503);
      const origin = request.headers.get("origin");
      if (origin !== new URL(process.env.APP_URL ?? request.url).origin) {
        throw new ServiceError("Open the invitation from the same address as the configured Google callback, or use email.", 409);
      }
      await limitAuth(request, preview.email);
      const { url, cookie } = await beginGoogleAuth("/join?google=ready", preview.email);
      return Response.json({ url }, { headers: { ...headers, "Set-Cookie": cookie } });
    }
    if (input.action === "register" && await getAuthUserFromRequest(request)) {
      throw new ServiceError("Sign out before creating a new account.", 409);
    }
    await limitAuth(request, preview.email);
    const user = await acceptWorkspaceInvite(input.token, input.action === "join" ? { user: await requireUser(request) } : input);
    const token = await createAuthSession(user);
    await revokeSession(request);
    return Response.json({ user }, { headers: { ...headers, "Set-Cookie": buildAuthCookie(token, request.url) } });
  } catch (error) {
    return errorResponse(error);
  }
}
