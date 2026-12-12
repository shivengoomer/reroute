import { requirePermission, requireUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { submitProposal } from "@/lib/operations";
import { assertOrigin } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    await submitProposal(user, (await context.params).id);
    return Response.json({ submitted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
