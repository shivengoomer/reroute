import assert from "node:assert/strict";
import test from "node:test";
import { agentEventSchema } from "../src/lib/contracts";
import { practiceCases } from "../src/data/practice-cases";
import { evaluatePolicy } from "../src/lib/policy";
import { shipmentInputSchema } from "../src/lib/saas-contracts";

for (const example of practiceCases) {
  test(`practice scenario: ${example.title}`, () => {
    const input = shipmentInputSchema.parse(example.input);
    const result = evaluatePolicy({
      id: example.key,
      title: example.title,
      description: input.disruptionSummary,
      customerTier: input.customerTier,
      deadlineDays: input.deadlineDays,
      currentEtaDays: input.currentEtaDays,
      penaltyPerDayCents: input.penaltyPerDayCents,
      budgetCapCents: input.budgetCapCents,
      routes: input.routes,
    });
    assert.equal(result.decision, example.expected);
    assert.equal(result.chosenRouteId, example.chosenRouteId);
  });
}

test("saved tool events with a legacy null proposal can reopen the case", () => {
  const event = agentEventSchema.parse({
    type: "tool_end",
    runId: "legacy-run",
    timestamp: "2026-12-10T12:00:00.000Z",
    tool: "get_shipment",
    ok: true,
    proposal: null,
  });
  assert.equal(event.proposal, undefined);
  assert.equal(event.tool, "get_shipment");
});
