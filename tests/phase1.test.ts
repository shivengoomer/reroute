import assert from "node:assert/strict";
import test from "node:test";
import { getPolicyScenario, policyScenarios } from "../src/data/scenarios";
import { PHASE1_EXPECTED } from "../src/evals/expected";
import { GET as getHealth } from "../src/app/api/health/route";
import { validateEnv } from "../src/lib/env";
import { centsToDollars, dollarsToCents, formatUsd } from "../src/lib/money";
import { evaluatePolicy } from "../src/lib/policy";

test("phase1: all six PLAN.md scenarios match expected decisions and routes", () => {
  assert.equal(policyScenarios.length, 6);
  for (const scenario of policyScenarios) {
    const expected = PHASE1_EXPECTED[scenario.id];
    assert.ok(expected, `Missing expected entry for ${scenario.id}`);
    const result = evaluatePolicy(scenario);
    assert.equal(result.decision, expected.decision, `${scenario.id} decision`);
    assert.equal(
      result.chosenRouteId,
      expected.chosenRouteId,
      `${scenario.id} routeId`,
    );
  }
});

test("phase1: standard-customer variant of scenario 6 picks ROUTE-B", () => {
  const priority = getPolicyScenario("priority");
  const standardVariant = {
    ...priority,
    customerTier: "standard" as const,
  };
  const result = evaluatePolicy(standardVariant);
  assert.equal(result.decision, "recommend_reroute");
  assert.equal(result.chosenRouteId, "ROUTE-B");
});

test("phase1: budget cap equal to route price is feasible", () => {
  const express = getPolicyScenario("express");
  const exactBudget = {
    ...express,
    budgetCapCents: 380000,
  };
  const result = evaluatePolicy(exactBudget);
  const air = result.options.find((o) => o.id === "AIR");
  assert.equal(air?.feasible, true);
  assert.equal(result.decision, "recommend_reroute");
  assert.equal(result.chosenRouteId, "AIR");
});

test("phase1: on-time shipment holds", () => {
  const hold = getPolicyScenario("hold");
  assert.ok(hold.currentEtaDays <= hold.deadlineDays);
  const result = evaluatePolicy(hold);
  assert.equal(result.decision, "hold");
  assert.equal(result.chosenRouteId, undefined);
});

test("phase1: money helpers convert and format integer cents", () => {
  assert.equal(dollarsToCents(3800), 380000);
  assert.equal(centsToDollars(380000), 3800);
  assert.equal(formatUsd(380000), "$3,800");
  assert.equal(formatUsd(12345), "$123.45");
});

test("phase1: env validation throws clear setup message when required vars are missing", () => {
  assert.throws(
    () => validateEnv({}),
    /Missing or invalid environment configuration/,
  );
  const valid = validateEnv({
    GROQ_API_KEY: "gsk_test_placeholder",
    GROQ_MODEL: "openai/gpt-oss-120b",
    APPROVAL_SECRET: "12345678901234567890123456789012",
    LANGFUSE_PUBLIC_KEY: "pk-lf-test",
    LANGFUSE_SECRET_KEY: "sk-lf-test",
    LANGFUSE_BASEURL: "https://cloud.langfuse.com",
    LIVE_RUNS_ENABLED: "false",
  });
  assert.equal(valid.LIVE_RUNS_ENABLED, false);
});

test("phase1: /api/health returns status ok and version", async () => {
  const response = await getHealth();
  assert.equal(response.status, 200);
  const body = (await response.json()) as { status: string; version: string };
  assert.equal(body.status, "ok");
  assert.ok(body.version.length > 0);
});
