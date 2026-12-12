import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { requireUser } from "@/lib/auth";
import { getRun, runSummary, assertRunCurrent } from "@/lib/operations";
import { claims, sign, sessionFor } from "@/lib/security";
import { errorResponse, ServiceError } from "@/lib/http";
import { runDetailSchema } from "@/lib/saas-contracts";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const doc = await getRun(user, (await context.params).id);
    let proposal = doc.proposal
      ? { ...doc.proposal, proposalToken: null as string | null }
      : null;
    let eligibilityReason: string | null = null;
    if (
      proposal &&
      doc.status === "awaiting_approval"
    ) {
      let eligible = true;
      try { await assertRunCurrent(user, doc); }
      catch(error) {
        if (!(error instanceof ServiceError) || error.status !== 409) throw error;
        eligible = false;
        eligibilityReason = "This historical proposal is no longer eligible. Verify the current case and investigate again.";
      }
      const chosenId = proposal.report.chosenRouteId;
      const route = proposal.options.find((r) => r.routeId === chosenId);
      if (route && eligible && hasWorkspacePermission(user.role, "approve")) {
        const expiry = Date.now() + 600000;
        proposal = {
          ...proposal,
          expiresAt: new Date(expiry).toISOString(),
          proposalToken: sign(
            claims("proposal", {
              runId: doc._id,
              scenarioId: doc.scenarioId,
              workspaceId: user.workspaceId,
              revision: doc.shipmentVersion,
              routeId: route.routeId,
              costCents: route.bookingCostCents,
              session: sessionFor(request),
              expiry,
            }),
          ),
        };
      }
    }
    return Response.json(
      {
        run: runDetailSchema.parse({
          ...runSummary(doc),
          events: doc.events,
          eligibilityReason,
          proposal,
          booking: doc.booking,
        }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
