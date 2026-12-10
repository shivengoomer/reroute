import {
  getAuthUserFromRequest,
  requireUser,
  requirePermission,
} from "@/lib/auth";
import { getWorkflow, actOnWorkflow } from "@/lib/workflow-service";
import { workflowActionSchema } from "@/lib/workflow-contracts";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    return Response.json(
      await getWorkflow(
        await getAuthUserFromRequest(request),
        (await context.params).id,
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const action = workflowActionSchema.parse(await readJson(request));
    return Response.json(
      await actOnWorkflow(user, (await context.params).id, action),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
