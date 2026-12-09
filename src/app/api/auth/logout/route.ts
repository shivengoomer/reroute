import { revokeSession, buildClearAuthCookie } from "@/lib/auth";
import { assertOrigin } from "@/lib/security";
import { errorResponse } from "@/lib/http";
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    await revokeSession(request);
    return Response.json(
      { ok: true },
      {
        headers: {
          "Set-Cookie": buildClearAuthCookie(request.url),
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
