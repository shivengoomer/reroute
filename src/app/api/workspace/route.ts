import { getAuthUserFromRequest } from "@/lib/auth";
import { database, storageConfigured } from "@/lib/database";
import { getSettings, listRuns, listShipments } from "@/lib/operations";
import { systemChecks } from "@/lib/system-checks";
import { workspaceResponseSchema } from "@/lib/saas-contracts";
import { errorResponse } from "@/lib/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const user = await getAuthUserFromRequest(request);
    const [shipments, runs, settings, checks] = await Promise.all([
      listShipments(user),
      listRuns(user),
      getSettings(user),
      systemChecks(),
    ]);
    const activity = user
      ? (
          await (
            await database()
          ).activity
            .find({ workspaceId: user.workspaceId })
            .sort({ createdAt: -1 })
            .limit(100)
            .toArray()
        ).map(({ _id, ...event }) => ({ id: _id, ...event }))
      : [];
    return Response.json(
      workspaceResponseSchema.parse({
        mode: user ? "workspace" : "demo",
        user,
        storageConfigured: storageConfigured(),
        shipments,
        runs,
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
