import {
  registerInputSchema,
  registerUser,
  createAuthSession,
  buildAuthCookie,
  limitAuth,
} from "@/lib/auth";
import { assertOrigin } from "@/lib/security";
import { errorResponse, readJson } from "@/lib/http";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const input = registerInputSchema.parse(await readJson(request));
    await limitAuth(request, input.email);
    const user = await registerUser(input);
    const token = await createAuthSession(user);
    return Response.json(
      { user },
      {
        status: 201,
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
