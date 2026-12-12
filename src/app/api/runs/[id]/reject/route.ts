import { transitionCase, withCaseTransaction } from "@/lib/case-lifecycle";
import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { assertRunCurrent } from "@/lib/operations";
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
    const doc = await withCaseTransaction(async (session) => {
      const { runs } = await database();
      const filter = { _id: id, workspaceId: user.workspaceId };
      const run = await runs.findOne(filter, { session });
      if (!run) throw new ServiceError("Proposal not found.", 404);
      if (run.rejectionReason === reason) return run;
      if (run.status !== "awaiting_approval" || run.approvedAt)
        throw new ServiceError("Only a pending proposal can be rejected.", 409);
      await assertRunCurrent(user, run, session);
      await transitionCase(run.shipmentId, "REJECTED", user, { session, note: reason });
      const updated = await runs.findOneAndUpdate(filter, {
        $set: { status: "completed", rejectionReason: reason, error: null },
      }, { returnDocument: "after", session });
      if (!updated) throw new ServiceError("Proposal not found.", 404);
      return updated;
    });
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
