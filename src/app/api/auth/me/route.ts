import { getAuthUserFromRequest } from "@/lib/auth";
import { storageConfigured } from "@/lib/database";
import { errorResponse } from "@/lib/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    return Response.json(
      {
        user: await getAuthUserFromRequest(request),
        storageConfigured: storageConfigured(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
