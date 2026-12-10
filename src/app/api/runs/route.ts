import { requireUser } from "@/lib/auth";
import { listRuns } from "@/lib/operations";
import { errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    return Response.json({
      runs: await listRuns(user),
      mode: "workspace",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
