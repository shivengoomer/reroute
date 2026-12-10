import type { CaseWorkflow } from "./workflow-contracts";
import { blankWorkflow } from "./workflow-contracts";
import { ServiceError } from "./http";
type CaseState = { version: number; status: string; workflow?: CaseWorkflow };
export function assertFactsVerified(shipment: CaseState) {
  const w = shipment.workflow ?? blankWorkflow();
  if (w.closure)
    throw new ServiceError(
      "This case is closed. Reopen it before starting another recovery.",
      409,
    );
  if (w.question && !w.answer)
    throw new ServiceError(
      "This case needs an answer before analysis can continue.",
      409,
    );
  if (w.verifiedVersion !== shipment.version)
    throw new ServiceError(
      "Verify the destination, deadline, budget and carrier quotes before analysis.",
      409,
    );
}
export { workflowStage } from "./workflow-state";
export function assertClosure(
  disposition: string,
  booking: { bookingId: string; runId: string } | null | undefined,
  run: { status: string; decision: string | null } | null | undefined,
) {
  if (disposition === "booking_verified") {
    if (!booking || run?.status !== "booked")
      throw new ServiceError(
        "A persisted booking confirmation is required before verifying this booking.",
        409,
      );
  } else {
    if (booking)
      throw new ServiceError(
        "A booked case must be closed as a verified booking.",
        409,
      );
    const decision = disposition === "held" ? "hold" : "escalate";
    if (run?.decision !== decision || !["hold", "escalate", "completed"].includes(run?.status ?? ""))
      throw new ServiceError(
        "The closure must match the latest hold or escalation decision.",
        409,
      );
  }
}
