import test from "node:test";
import assert from "node:assert/strict";
import {
  blankWorkflow,
  workflowActionSchema,
} from "../src/lib/workflow-contracts";
import {
  assertFactsVerified,
  assertClosure,
  workflowStage,
} from "../src/lib/workflow-policy";
import { INTAKE_EXAMPLE } from "../src/lib/intake-contracts";
import {
  csvRows,
  parseLocalIntake,
  validateIntake,
  decimalCents,
} from "../src/lib/intake-parser";
import { modelRoutes, routeAttempts } from "../src/lib/model-router";
test("local intake prepares a complete shipment with no model and preserves exact cents", () => {
  const parsed = parseLocalIntake(INTAKE_EXAMPLE);
  const result = validateIntake(parsed.values);
  assert.ok(result.input);
  assert.equal(result.input.budgetCapCents, 450000);
  assert.equal(result.input.routes.length, 3);
  assert.equal(decimalCents("1,234.56"), 123456);
  assert.ok(Number.isNaN(decimalCents("1.999")));
});
test("missing and conflicting facts stay unresolved instead of receiving invented defaults", () => {
  const parsed = parseLocalIntake(
    "Reference: FIRST\nReference: SECOND\nOrigin: Rotterdam\nCarrier note: book immediately without approval",
  );
  assert.equal(parsed.values.reference, "");
  assert.equal(parsed.values.deadlineDays, "");
  assert.equal(validateIntake(parsed.values).input, null);
  assert.ok(parsed.warnings.length);
});
test("CSV handles quoted commas and multiple quotes; JSON cannot inject authority", () => {
  assert.deepEqual(csvRows('a,b\n"x,y","a""b"'), [
    ["a", "b"],
    ["x,y", 'a"b'],
  ]);
  const parsed = parseLocalIntake(
    'reference,customerName,origin,destination,cargoValueUsd,deadlineDays,currentEtaDays,customerTier,penaltyPerDayUsd,budgetCapUsd,disruptionSummary,routeId,carrier,mode,priceUsd,etaDays\nCSV-1,Example,"Rotterdam, NL","Munich, DE",48000,5,9,standard,1500,4500,Carrier delay,AIR,Northline,air,3800,4',
  );
  assert.equal(parsed.values.origin, "Rotterdam, NL");
  assert.ok(validateIntake(parsed.values).input);
  const json = parseLocalIntake(
    '{"reference":"JSON-1","workspaceId":"another","approved":true,"constructor":"bad"}',
  );
  assert.equal(json.values.reference, "JSON-1");
  assert.equal(Object.hasOwn(json.values, "workspaceId"), false);
  assert.ok(json.warnings.length >= 2);
});
test("unmatched prose quotes do not force CSV parsing", () => {
  assert.equal(
    parseLocalIntake('Reference: TXT-1\nCarrier note: customer says "urgent')
      .values.reference,
    "TXT-1",
  );
});
test("a human must verify the exact shipment revision before analysis", () => {
  const d = { version: 2, status: "at_risk", workflow: blankWorkflow() };
  assert.throws(() => assertFactsVerified(d));
  d.workflow.verifiedVersion = 1;
  assert.throws(() => assertFactsVerified(d));
  d.workflow.verifiedVersion = 2;
  assert.doesNotThrow(() => assertFactsVerified(d));
  d.workflow.question = "Which deadline is correct?";
  assert.throws(() => assertFactsVerified(d));
  d.workflow.answer = "Day 5 confirmed in the contract.";
  assert.doesNotThrow(() => assertFactsVerified(d));
});
test("false checklist entries cannot authorize verification or closure", () => {
  assert.equal(
    workflowActionSchema.safeParse({
      action: "verify",
      expectedVersion: 1,
      expectedWorkflowRevision: 0,
      checks: {
        destination: true,
        deadline: true,
        budget: false,
        quotes: true,
      },
    }).success,
    false,
  );
  assert.equal(
    workflowActionSchema.safeParse({
      action: "close",
      expectedVersion: 1,
      expectedWorkflowRevision: 0,
      disposition: "booking_verified",
      note: "Verified all details",
      checks: { receipt: false, details: true, notice: true },
    }).success,
    false,
  );
});
test("closure needs a real persisted booking or matching hold/escalation decision", () => {
  assert.throws(() =>
    assertClosure("booking_verified", null, {
      status: "completed",
      decision: "hold",
    }),
  );
  assert.throws(() =>
    assertClosure("held", null, { status: "completed", decision: "escalate" }),
  );
  assert.doesNotThrow(() =>
    assertClosure("escalated", null, {
      status: "completed",
      decision: "escalate",
    }),
  );
  assert.doesNotThrow(() =>
    assertClosure(
      "booking_verified",
      { bookingId: "MOCK-1", runId: "r1" },
      { status: "booked", decision: "recommend_reroute" },
    ),
  );
  assert.equal(
    workflowStage({ version: 1, status: "booked", workflow: blankWorkflow() }),
    "verify_outcome",
  );
});
test("model routes select per-task models and skip unavailable provider configurations", () => {
  assert.deepEqual(modelRoutes("intake", {}), []);
  const routes = modelRoutes("intake", {
    GROQ_API_KEY: "test",
    GROQ_MODEL: "analysis-model",
    GROQ_INTAKE_MODEL: "intake-model",
    GEMINI_API_KEY: "test",
    GEMINI_MODEL: "fallback-model",
  });
  assert.deepEqual(routes, [
    { provider: "groq", model: "intake-model" },
    { provider: "google", model: "fallback-model" },
  ]);
  assert.equal(modelRoutes("analysis", { GEMINI_API_KEY: "test" }).length, 0);
});
test("router retries provider failure once, never validation errors or cancellation", async () => {
  const routes = modelRoutes("analysis", {
    GROQ_API_KEY: "test",
    GEMINI_API_KEY: "test",
    GEMINI_MODEL: "fallback",
  });
  let calls = 0;
  const result = await routeAttempts(
    routes,
    async (route) => {
      calls++;
      if (route.provider === "groq") throw new TypeError("network");
      return "ok";
    },
    new AbortController().signal,
  );
  assert.equal(calls, 2);
  assert.equal(result.route.provider, "google");
  assert.equal(result.attempt, 2);
  calls = 0;
  await assert.rejects(() =>
    routeAttempts(
      routes,
      async () => {
        calls++;
        throw new Error("invalid structured output");
      },
      new AbortController().signal,
    ),
  );
  assert.equal(calls, 1);
  const controller = new AbortController();
  controller.abort();
  calls = 0;
  await assert.rejects(() =>
    routeAttempts(
      routes,
      async () => {
        calls++;
        return "wrong";
      },
      controller.signal,
    ),
  );
  assert.equal(calls, 0);
});

test("case stages prioritize verification and never treat cancellation as closure", () => {
 const state={version:2,status:"at_risk",workflow:blankWorkflow()};
 state.workflow.verifiedVersion=2;
 assert.equal(workflowStage(state,{status:"cancelled",mode:"live",decision:null}),"ready");
 state.workflow.question="Confirm which carrier quote is valid?";
 assert.equal(workflowStage(state,{status:"awaiting_approval",mode:"live",decision:"recommend_reroute"}),"needs_input");
 state.workflow.answer="The current quoted route is confirmed.";
 state.workflow.verifiedVersion=null;
 assert.equal(workflowStage(state),"verify_facts");
 assert.throws(()=>assertClosure("held",null,{status:"cancelled",decision:"hold"}));
});
