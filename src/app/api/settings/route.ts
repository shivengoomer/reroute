import {
  getAuthUserFromRequest,
  requireUser,
  requirePermission,
} from "@/lib/auth";
import { database } from "@/lib/database";
import { getSettings, audit } from "@/lib/operations";
import { settingsSchema } from "@/lib/saas-contracts";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await getAuthUserFromRequest(request);
    return Response.json({
      settings: await getSettings(user),
      mode: user ? "workspace" : "demo",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const settings = settingsSchema.parse(await readJson(request));
    const db = await database();
    await db.workspaces.updateOne(
      { _id: user.workspaceId },
      { $set: { settings } },
    );
    await db.users.updateOne(
      { _id: user.id, workspaceId: user.workspaceId },
      { $set: { name: settings.operatorName } },
    );
    await audit(user, "settings_updated", "Workspace settings updated.", null);
    return Response.json({ settings });
  } catch (error) {
    return errorResponse(error);
  }
}
