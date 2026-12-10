import { compare, carrierInstructionDetected } from "./policy";
import type { Proposal, Scenario } from "./contracts";
export function buildPreview(
  scenario: Scenario,
  runId = `preview-${scenario.id}`,
): Proposal {
  const result = compare(scenario);
  const proposal: Proposal = {
    runId,
    scenarioId: scenario.id,
    options: result.options,
    baseline: result.baseline,
    budgetCapCents: result.budgetCapCents,
    savingsCents: result.chosen
      ? result.baseline.totalCents - result.chosen.totalCents
      : 0,
    expiresAt: new Date().toISOString(),
    proposalToken: null,
    usage: { inputTokens: 0, outputTokens: 0 },
    durationMs: 0,
    traceId: null,
    report: {
      decision: result.decision,
      chosenRouteId: result.chosen?.routeId ?? null,
      rationale:
        result.decision === "hold"
          ? "Deterministic comparison: keep the current route because it meets the deadline or no affordable alternative lowers total cost."
          : result.decision === "escalate"
            ? "Deterministic comparison: every alternative exceeds the approved booking budget. A manager must review the budget before any change."
            : "Deterministic comparison: this affordable route has the lowest verified total cost and improves on staying with the delayed shipment. This is a deterministic preview, not an AI analysis.",
      evidence: [
        {
          tool: "case_facts",
          fact: `Current arrival is day ${scenario.shipment.currentEtaDays}; deadline is day ${scenario.shipment.deadlineDay}.`,
        },
        {
          tool: "case_contract",
          fact: `Booking budget: $${scenario.sla.budgetCapUsd}. Daily late penalty: $${scenario.sla.penaltyPerDayUsd}.`,
        },
        {
          tool: "cost_policy",
          fact: "The table and charts use the same server-calculated booking and late-penalty amounts.",
        },
      ],
      risks: [
        "Computed from supplied case facts. No model or MCP investigation ran; booking requires a live proposal.",
      ],
      customerNoticeDraft: null,
      injectionFlagged: carrierInstructionDetected(scenario),
    },
  };

  return proposal;
}
