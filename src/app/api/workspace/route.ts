import { requireUser } from "@/lib/auth";
import { database, storageConfigured } from "@/lib/database";
import { getSettings, listRuns, listShipments } from "@/lib/operations";
import { systemChecks } from "@/lib/system-checks";
import { workspaceResponseSchema } from "@/lib/saas-contracts";
import { errorResponse } from "@/lib/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const db = await database();
    const [shipments, runs, settings, checks, pendingApprovalCount, activityDocs] = await Promise.all([
      listShipments(user),
      listRuns(user),
      getSettings(user),
      systemChecks(),
      db.runs.countDocuments({ workspaceId: user.workspaceId, mode: "live", status: "awaiting_approval" }),
      db.activity.find({ workspaceId: user.workspaceId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(100)
        .toArray(),
    ]);
    const activity = activityDocs.map(({ _id, ...event }) => ({ id: _id, ...event }));
    return Response.json(
      workspaceResponseSchema.parse({
        mode: "workspace",
        user,
        storageConfigured: storageConfigured(),
        shipments,
        runs,
        pendingApprovalCount,
        activity,
        settings,
        checks,
      }),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
