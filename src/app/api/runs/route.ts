import { getAuthUserFromRequest } from "@/lib/auth";
import { listRuns } from "@/lib/operations";
import { errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await getAuthUserFromRequest(request);
    return Response.json({
      runs: await listRuns(user),
      mode: user ? "workspace" : "demo",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
