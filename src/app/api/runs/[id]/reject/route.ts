import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { getRun, audit } from "@/lib/operations";
import { database } from "@/lib/database";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse, ServiceError } from "@/lib/http";
import { runDetailSchema } from "@/lib/saas-contracts";
import { runSummary } from "@/lib/operations";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "approve");
    const { reason } = z
      .object({ reason: z.string().trim().min(3).max(400) })
      .strict()
      .parse(await readJson(request));
    const id = (await context.params).id;
    await getRun(user, id);
    const doc = await (
      await database()
    ).runs.findOneAndUpdate(
      { _id: id, workspaceId: user.workspaceId, status: "awaiting_approval" },
      {
        $set: {
          status: "hold",
          rejectionReason: reason,
          error: `Proposal declined: ${reason}`,
        },
      },
      { returnDocument: "after" },
    );
    if (!doc)
      throw new ServiceError("Only a pending proposal can be declined.", 409);
    await audit(user, "proposal_declined", `Proposal declined: ${reason}`, id);
    return Response.json({
      run: runDetailSchema.parse({
        ...runSummary(doc),
        proposal: doc.proposal
          ? { ...doc.proposal, proposalToken: null }
          : null,
        booking: doc.booking,
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
