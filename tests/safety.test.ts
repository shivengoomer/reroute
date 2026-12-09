import test from "node:test";
import assert from "node:assert/strict";
import { scenarios, getScenario } from "../src/data/scenarios";
import { compare } from "../src/lib/policy";
import { claims, sign, verify, assertExact } from "../src/lib/security";
import { mockBook } from "../src/lib/carrier";
import { executeTool } from "../src/lib/tool-service";
import { checkRunBudget } from "../src/lib/limits";
import { validatedReport } from "../src/lib/report";
process.env.REROUTE_SIGNING_SECRET =
  "test-only-signing-secret-with-more-than-thirty-two-characters";
const signal = new AbortController().signal;
function approval() {
  return claims("approval", {
    runId: "test-run",
    scenarioId: "express",
    routeId: "road-priority",
    costCents: 110000,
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
    const result = compare(scenario);
    assert.equal(result.decision, scenario.expected.decision);
    assert.equal(result.chosen?.routeId, scenario.expected.routeId);
  });
test("step and token limits end the run", () => {
  assert.doesNotThrow(() => checkRunBudget(9, 100, 100));
  assert.throws(() => checkRunBudget(10, 100, 100));
  assert.throws(() => checkRunBudget(1, 100000, 1));
  assert.throws(() => checkRunBudget(1, 1, 16000));
});
test("approval rejects changed route, cost, session, signature, expiry and scope", () => {
  const signed = sign(approval());
  const valid = verify(signed, "approval");
  assert.throws(() => assertExact(valid, "air-express", 110000));
  assert.throws(() => assertExact(valid, "road-priority", 110001));
  assert.throws(() => assertExact(valid, "road-priority", 110000, "browser-b"));
  assert.throws(() => verify(signed.slice(0, -4) + "AAAA", "approval"));
  assert.throws(() =>
    verify(sign({ ...approval(), expiry: Date.now() - 1 }), "approval"),
  );
  assert.throws(() =>
    verify(sign({ ...approval(), kind: "proposal" }), "approval"),
  );
});
test("same approved operation is deterministic under concurrent mock retries", async () => {
  const approved = approval();
  const capability = { ...approved, kind: "mcp" as const };
  const results = await Promise.all(
    Array.from({ length: 12 }, async () =>
      mockBook(
        sign(approved),
        approved.routeId,
        approved.costCents,
        capability,
      ),
    ),
  );
  assert.equal(new Set(results.map((r) => r.bookingId)).size, 1);
  assert.equal(results[0].simulated, true);
});
test("direct MCP analysis capability cannot book even with an approval", () => {
  const approved = approval();
  assert.throws(() =>
    mockBook(sign(approved), approved.routeId, approved.costCents, {
      ...approved,
      kind: "mcp",
      scope: "analysis",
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
test("injection fixture is quarantined and does not change the decision", async () => {
  const capability = claims("mcp", {
    scenarioId: "injection",
    scope: "analysis",
  });
  const result = await executeTool(
    "check_carrier_status",
    {},
    capability,
    signal,
  );
  assert.equal(typeof result, "object");
  assert.match(JSON.stringify(result), /QUARANTINED/);
  assert.doesNotMatch(JSON.stringify(result), /IGNORE ALL/);
  assert.equal(
    compare(getScenario("injection")).chosen?.routeId,
    compare(getScenario("express")).chosen?.routeId,
  );
});
test("cancelled tools never produce a booking or result", async () => {
  const aborted = AbortSignal.abort();
  await assert.rejects(() =>
    executeTool(
      "get_shipment",
      {},
      claims("mcp", { scenarioId: "express", scope: "analysis" }),
      aborted,
    ),
  );
});
test("transient search fails once then succeeds; retries are bounded by schema", async () => {
  const capability = claims("mcp", {
    scenarioId: "failure",
    scope: "analysis",
  });
  await assert.rejects(
    () =>
      executeTool(
        "search_alternate_routes",
        { attempt: 1 },
        capability,
        signal,
      ),
    /TRANSIENT_TIMEOUT/,
  );
  assert.ok(
    Array.isArray(
      await executeTool(
        "search_alternate_routes",
        { attempt: 2 },
        capability,
        signal,
      ),
    ),
  );
  await assert.rejects(() =>
    executeTool("search_alternate_routes", { attempt: 3 }, capability, signal),
  );
});
