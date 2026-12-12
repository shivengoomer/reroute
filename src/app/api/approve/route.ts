import { transitionCase, withCaseTransaction } from "@/lib/case-lifecycle";
import { z } from "zod";
import {
  sign,
  verify,
  assertExact,
  assertOrigin,
  sessionFor,
} from "@/lib/security";
import { requireUser, requirePermission } from "@/lib/auth";
import {
  assertRunCurrent,
} from "@/lib/operations";
import { database } from "@/lib/database";
import { compare } from "@/lib/policy";
import { readJson, errorResponse, ServiceError } from "@/lib/http";
const schema = z
  .object({
    proposalToken: z.string(),
    routeId: z.string(),
    costCents: z.number().int().nonnegative(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    if (process.env.PREVIEW_ONLY === "true")
      throw new ServiceError("Booking is disabled in preview mode.", 503);
    const body = schema.parse(await readJson(request));
    const proposal = verify(body.proposalToken, "proposal");
    assertExact(proposal, body.routeId, body.costCents, sessionFor(request));
    const user = await requireUser(request);
    requirePermission(user, "approve");
    if (proposal.workspaceId !== user.workspaceId)
      throw new ServiceError("This quote does not belong to your workspace.", 403);

    const expiry = Math.min(proposal.expiry, Date.now() + 120000);
    const db = await database();
    await withCaseTransaction(async (session) => {
      const filter = { _id: proposal.runId, workspaceId: user.workspaceId };
      const run = await db.runs.findOne(filter, { session });
      if (!run) throw new ServiceError("Proposal not found.", 404);
      await assertRunCurrent(user, run, session);
      if (run.shipmentVersion !== proposal.revision || run.scenarioId !== proposal.scenarioId)
        throw new ServiceError("The quote version changed. Open the current proposal.", 409);
      const chosen = compare(run.snapshot).chosen;
      if (!chosen || chosen.routeId !== body.routeId || chosen.bookingCostCents !== body.costCents)
        throw new ServiceError("This quote is not eligible for booking.", 409);

      const priorApproval = await db.approvals.findOne(filter, { session });
      const approvedAt = run.approvedAt ?? priorApproval?.approvedAt ?? new Date().toISOString();
      if (run.status !== "booked") {
        await transitionCase(run.shipmentId, "APPROVED", user, { session, note: `Approved exact quote ${chosen.routeId}.` });
        if (!run.approvedAt) await db.runs.updateOne(filter, { $set: { approvedAt } }, { session });
      }
      await db.approvals.updateOne(filter, {
        $set: { expiresAt: new Date(expiry) },
        $setOnInsert: {
          routeId: chosen.routeId,
          costCents: chosen.bookingCostCents,
          shipmentVersion: proposal.revision,
          approverId: user.id,
          approvedAt,
        },
      }, { upsert: true, session });
    });
    const approvalToken = sign({ ...proposal, kind: "approval", scope: "booking", expiry });
    return Response.json(
      { approvalToken, expiresAt: new Date(expiry).toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
