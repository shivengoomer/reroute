import {
  blankWorkflow,
  type CaseWorkflow,
  type WorkflowStage,
} from "./workflow-contracts";
type CaseState = { version: number; status: string; workflow?: CaseWorkflow };
export function workflowStage(
  shipment: CaseState,
  run?: { status: string; mode: string; decision: string | null } | null,
): WorkflowStage {
  const w = shipment.workflow ?? blankWorkflow();
  if (shipment.status === "archived") return "archived";
  if (w.closure) return "closed";
  if (shipment.status === "booked") return "verify_outcome";
  if (w.question && !w.answer) return "needs_input";
  if (w.verifiedVersion !== shipment.version) return "verify_facts";
  if (run?.status === "running") return "running";
  if (run?.mode === "live" && run.status === "awaiting_approval")
    return "awaiting_approval";
  if (run && (run.decision === "hold" || run.decision === "escalate"))
    return "review_decision";
  return "ready";
}
