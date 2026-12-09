import { getScenario } from "@/data/scenarios";
import { compare } from "@/lib/policy";
import { errorResponse } from "@/lib/http";
import type { Proposal } from "@/lib/contracts";
export async function GET(request: Request) {
  try {
    const scenario = getScenario(
      new URL(request.url).searchParams.get("scenarioId") ?? "express",
    );
    const result = compare(scenario);
    const proposal: Proposal = {
      runId: `preview-${scenario.id}`,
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
            ? "Sample comparison: keep the current route because it meets the deadline or no affordable alternative lowers total cost."
            : result.decision === "escalate"
              ? "Sample comparison: every alternative exceeds the approved booking budget. A manager must review the budget before any change."
              : "Sample comparison: this affordable route has the lowest verified total cost and improves on staying with the delayed shipment. This is a deterministic preview, not an AI analysis.",
        evidence: [
          {
            tool: "sample_shipment",
            fact: `Current arrival is day ${scenario.shipment.currentEtaDays}; deadline is day ${scenario.shipment.deadlineDay}.`,
          },
          {
            tool: "sample_contract",
            fact: `Booking budget: $${scenario.sla.budgetCapUsd}. Daily late penalty: $${scenario.sla.penaltyPerDayUsd}.`,
          },
          {
            tool: "sample_policy",
            fact: "The table and charts use the same server-calculated booking and late-penalty amounts.",
          },
        ],
        risks: [
          "Sample data only. No live model or MCP run occurred for this preview. Approval and booking are disabled.",
        ],
        customerNoticeDraft: null,
        injectionFlagged: scenario.id === "injection",
      },
    };
    return Response.json(proposal, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
