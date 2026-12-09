import {
  loginInputSchema,
  authenticateUser,
  createAuthSession,
  buildAuthCookie,
  limitAuth,
} from "@/lib/auth";
import { assertOrigin } from "@/lib/security";
import { errorResponse, readJson, ServiceError } from "@/lib/http";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const input = loginInputSchema.parse(await readJson(request));
    await limitAuth(request, input.email);
    const user = await authenticateUser(input.email, input.password);
    if (!user) throw new ServiceError("Invalid email or password.", 401);
    const token = await createAuthSession(user);
    return Response.json(
      { user },
      {
        headers: {
          "Set-Cookie": buildAuthCookie(token, request.url),
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
