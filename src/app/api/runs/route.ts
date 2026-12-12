import { requireUser } from "@/lib/auth";
import { listPendingApprovals, listRuns } from "@/lib/operations";
import { errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    return Response.json({
      runs: await (new URL(request.url).searchParams.get("view") === "approvals" ? listPendingApprovals(user) : listRuns(user)),
      mode: "workspace",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
