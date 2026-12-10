import { z } from "zod";
import {
  claims,
  sign,
  verify,
  assertExact,
  assertOrigin,
  sessionFor,
} from "@/lib/security";
import { requireUser, requirePermission } from "@/lib/auth";
import {
  getRun,
  assertRunCurrent,
  resolveRunScenario,
  audit,
} from "@/lib/operations";
import { database } from "@/lib/database";
import { compare } from "@/lib/policy";
import { getScenario } from "@/data/scenarios";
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
    if (proposal.workspaceId !== user.workspaceId) throw new ServiceError("This quote does not belong to your workspace.",403);
    let scenario;
    if (user) {
      requirePermission(user, "approve");
      if (user.workspaceId !== proposal.workspaceId)
        throw new ServiceError("Proposal not found.", 404);
      const run = await getRun(user, proposal.runId);
      await assertRunCurrent(user, run);
      if (run.shipmentVersion !== proposal.revision)
        throw new ServiceError(
          "The quote version changed. Run a new analysis.",
          409,
        );
      scenario = await resolveRunScenario(
        claims("mcp", { ...proposal, kind: "mcp" }),
      );
    } else scenario = getScenario(proposal.scenarioId);
    const chosen = compare(scenario).chosen;
    if (
      !chosen ||
      chosen.routeId !== body.routeId ||
      chosen.bookingCostCents !== body.costCents
    )
      throw new ServiceError("This quote is not eligible for booking.", 409);
    const expiry = Math.min(proposal.expiry, Date.now() + 120000);
    const approvalToken = sign({
      ...proposal,
      kind: "approval",
      scope: "booking",
      expiry,
    });
    if (user) {
      const db = await database();
      await db.approvals.updateOne(
        { _id: proposal.runId, workspaceId: user.workspaceId },
        {
          $set: {
            routeId: chosen.routeId,
            costCents: chosen.bookingCostCents,
            shipmentVersion: proposal.revision,
            approverId: user.id,
            approvedAt: new Date().toISOString(),
            expiresAt: new Date(expiry),
          },
        },
        { upsert: true },
      );
      await audit(
        user,
        "proposal_approved",
        `Exact quote approved for ${chosen.carrier}.`,
        proposal.runId,
        `approval:${proposal.runId}`,
      );
    }
    return Response.json(
      { approvalToken, expiresAt: new Date(expiry).toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
