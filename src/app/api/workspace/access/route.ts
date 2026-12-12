import { requirePermission, requireUser } from "@/lib/auth";
import { errorResponse, readJson } from "@/lib/http";
import { assertOrigin } from "@/lib/security";
import { accessActionSchema } from "@/lib/workspace-access-contracts";
import { changeWorkspaceRole, createWorkspaceInvite, listWorkspaceAccess, revokeWorkspaceInvite, switchWorkspace } from "@/lib/workspace-access";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    return Response.json(await listWorkspaceAccess(await requireUser(request)), { headers });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const actor = await requireUser(request);
    const input = accessActionSchema.parse(await readJson(request));
    if (input.action === "switch") {
      await switchWorkspace(request, actor, input.id);
    } else {
      requirePermission(actor, "manage_settings");
      if (input.action === "invite") return Response.json({ token: await createWorkspaceInvite(actor, input.email, input.role) }, { status: 201, headers });
      if (input.action === "revoke") await revokeWorkspaceInvite(actor, input.id);
      if (input.action === "change_role") await changeWorkspaceRole(actor, input.id, input.role);
    }
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    return errorResponse(error);
  }
}
