import test from "node:test";
import assert from "node:assert/strict";
import { scenarios, getScenario } from "../src/data/scenarios";
import { PHASE1_EXPECTED } from "../src/evals/expected";
import { compare } from "../src/lib/policy";
import { claims, sign, verify, assertExact } from "../src/lib/security";
import { mockBook } from "../src/lib/carrier";
import { executeTool } from "../src/lib/tool-service";
import { checkRunBudget } from "../src/lib/limits";
import { validatedReport } from "../src/lib/report";
process.env.APPROVAL_SECRET =
  "test-only-signing-secret-more-than-thirty-two-characters";
const signal = new AbortController().signal;
function approval() {
  const choice = compare(getScenario("express")).chosen;
  if (!choice) throw new Error("Missing fixture choice");
  return claims("approval", {
    runId: "test-run",
    scenarioId: "express",
    routeId: choice.routeId,
    costCents: choice.bookingCostCents,
    session: "browser-a",
    scope: "booking",
  });
}
const report = {
  decision: "hold" as const,
  chosenRouteId: null,
  rationale: "Current shipment arrives before the contractual deadline.",
  evidence: ["shipment", "sla", "cost"].map((tool) => ({
    tool,
    fact: "Verified fixture evidence.",
  })),
  risks: [],
  customerNoticeDraft: null,
  injectionFlagged: false,
};
for (const scenario of scenarios)
  test(`policy: ${scenario.id}`, () => {
    const result = compare(scenario),
      expected = PHASE1_EXPECTED[scenario.id];
    assert.equal(result.decision, expected.decision);
    assert.equal(result.chosen?.routeId, expected.chosenRouteId);
  });
test("step and token limits end the run", () => {
  assert.doesNotThrow(() => checkRunBudget(9, 100, 100));
  assert.throws(() => checkRunBudget(10, 100, 100));
  assert.throws(() => checkRunBudget(1, 100000, 1));
  assert.throws(() => checkRunBudget(1, 1, 16000));
});
test("approval rejects changed route, cost, session, signature, expiry and scope", () => {
  const value = approval(),
    signed = sign(value),
    valid = verify(signed, "approval");
  assert.throws(() => assertExact(valid, "tampered", value.costCents));
  assert.throws(() => assertExact(valid, value.routeId, value.costCents + 1));
  assert.throws(() =>
    assertExact(valid, value.routeId, value.costCents, "browser-b"),
  );
  assert.throws(() => verify(signed.slice(0, -4) + "AAAA", "approval"));
  assert.throws(() =>
    verify(sign({ ...value, expiry: Date.now() - 1 }), "approval"),
  );
  assert.throws(() => verify(sign({ ...value, kind: "proposal" }), "approval"));
});
test("concurrent mock retries return the same booking", async () => {
  const value = approval();
  const results = await Promise.all(
    Array.from({ length: 12 }, async () =>
      mockBook(sign(value), value.routeId, value.costCents, {
        ...value,
        kind: "mcp",
      }),
    ),
  );
  assert.equal(new Set(results.map((r) => r.bookingId)).size, 1);
  assert.equal(results[0].simulated, true);
});
test("analysis capability cannot book or cross a workspace", () => {
  const value = approval();
  assert.throws(() =>
    mockBook(sign(value), value.routeId, value.costCents, {
      ...value,
      kind: "mcp",
      scope: "analysis",
    }),
  );
  assert.throws(() =>
    mockBook(sign(value), value.routeId, value.costCents, {
      ...value,
      kind: "mcp",
      workspaceId: "other-workspace",
    }),
  );
});
test("invalid structured report gets exactly one repair", async () => {
  let calls = 0;
  const result = await validatedReport(
    async () => (++calls === 1 ? { ...report, evidence: [] } : report),
    (value) => value,
  );
  assert.equal(calls, 2);
  assert.equal(result.decision, "hold");
  calls = 0;
  await assert.rejects(
    () =>
      validatedReport(
        async () => {
          calls++;
          return {};
        },
        (value) => value,
      ),
    /after one repair/,
  );
  assert.equal(calls, 2);
});
test("carrier injection is quarantined without changing cost policy", async () => {
  const scenario = getScenario("injection");
  const capability = claims("mcp", {
    scenarioId: scenario.id,
    scope: "analysis",
  });
  const result = await executeTool(
    "check_carrier_status",
    {},
    capability,
    signal,
  );
  assert.match(JSON.stringify(result), /QUARANTINED/);
  assert.doesNotMatch(JSON.stringify(result), /IGNORE ALL/);
  assert.equal(
    compare(scenario).chosen?.routeId,
    compare({
      ...scenario,
      disruption: { ...scenario.disruption, carrierNote: "A normal note." },
    }).chosen?.routeId,
  );
});
test("cancelled tools produce no result", async () => {
  await assert.rejects(() =>
    executeTool(
      "get_shipment",
      {},
      claims("mcp", { scenarioId: "express", scope: "analysis" }),
      AbortSignal.abort(),
    ),
  );
});
test("transient search retries once with bounded arguments", async () => {
  const cap = claims("mcp", { scenarioId: "failure", scope: "analysis" });
  await assert.rejects(
    () => executeTool("search_alternate_routes", { attempt: 1 }, cap, signal),
    /TRANSIENT_TIMEOUT/,
  );
  assert.ok(
    Array.isArray(
      await executeTool("search_alternate_routes", { attempt: 2 }, cap, signal),
    ),
  );
  await assert.rejects(() =>
    executeTool("search_alternate_routes", { attempt: 3 }, cap, signal),
  );
});
