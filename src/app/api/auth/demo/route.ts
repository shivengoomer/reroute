import { z } from "zod";
import { AUTH_COOKIE_NAME, buildAuthCookie, buildClearAuthCookie, createAuthSession, getAuthUserFromRequest, limitAuth, parseCookieValue, requireUser } from "@/lib/auth";
import { createWalkthrough, demoEnabled, isWalkthroughWorkspace, walkthroughManager } from "@/lib/demo-workspace";
import { errorResponse, readJson, ServiceError } from "@/lib/http";
import { assertOrigin } from "@/lib/security";

const returnCookie = "reroute_walkthrough_return";

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    if (!demoEnabled()) throw new ServiceError("The demo workspace is unavailable.", 404);
    const { action } = z.object({ action: z.enum(["start", "manager", "leave"]) }).strict().parse(await readJson(request));
    if (action === "leave") {
      const user = await requireUser(request);
      if (!isWalkthroughWorkspace(user.workspaceId)) throw new ServiceError("This is not a walkthrough session.", 403);
      const previous = parseCookieValue(request.headers.get("cookie"), returnCookie);
      const original = previous ? await getAuthUserFromRequest(new Request(request.url, {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${encodeURIComponent(previous)}` },
      })) : null;
      const headers = new Headers({ "Cache-Control": "no-store" });
      headers.append("Set-Cookie", original && previous ? buildAuthCookie(previous, request.url) : buildClearAuthCookie(request.url));
      headers.append("Set-Cookie", buildClearAuthCookie(request.url).replace(AUTH_COOKIE_NAME, returnCookie));
      return Response.json({ next: original ? "/dashboard" : "/login" }, { headers });
    }
    if (action === "manager") {
      const manager = await walkthroughManager(await requireUser(request));
      if (!manager) throw new ServiceError("The manager switch is for the demo workspace.", 403);
      const token = await createAuthSession(manager);
      return Response.json({ next: "/approvals" }, { headers: { "Set-Cookie": buildAuthCookie(token, request.url), "Cache-Control": "no-store" } });
    }
    // Limit throwaway workspace creation by client IP without grouping every visitor under one email.
    const client = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    await limitAuth(request, `walkthrough:${client}`);
    const { analyst, shipmentId } = await createWalkthrough();
    const token = await createAuthSession(analyst);
    const original = await getAuthUserFromRequest(request);
    const previous = parseCookieValue(request.headers.get("cookie"), AUTH_COOKIE_NAME);
    const headers = new Headers({ "Cache-Control": "no-store" });
    headers.append("Set-Cookie", buildAuthCookie(token, request.url));
    if (original && previous && !isWalkthroughWorkspace(original.workspaceId))
      headers.append("Set-Cookie", buildAuthCookie(previous, request.url).replace(AUTH_COOKIE_NAME, returnCookie));
    return Response.json({ next: `/cases/${encodeURIComponent(shipmentId)}` }, { headers });
  } catch (error) {
    return errorResponse(error);
  }
}
