import test from "node:test";
import assert from "node:assert/strict";
import { computeSlaPenaltyCents, evaluatePolicy } from "@/lib/policy";
import { getPolicyScenario } from "@/data/scenarios";
import { PHASE1_EXPECTED } from "@/evals/expected";
import { evaluateContractExtractionFixtures } from "@/evals/contract-fixtures";
import { validateExtractedSlaContract } from "@/lib/sla-contract";

test("computeSlaPenaltyCents preserves flat $1,500/day case unchanged", () => {
  const flat = computeSlaPenaltyCents({
    etaDays: 9,
    deadlineDays: 5,
    penaltyPerDayCents: 150000,
  });
  assert.equal(flat, 600000);
});

test("computeSlaPenaltyCents applies grace days and penalty cap in integer cents", () => {
  const capped = computeSlaPenaltyCents({
    etaDays: 9,
    deadlineDays: 5,
    penaltyPerDayCents: 150000,
    graceDays: 1,
    penaltyCapCents: 200000,
  });
  // late_days = 4, billable = 4 - 1 = 3, uncapped = 450000, cap = 200000
  assert.equal(capped, 200000);

  const withinGrace = computeSlaPenaltyCents({
    etaDays: 6,
    deadlineDays: 5,
    penaltyPerDayCents: 150000,
    graceDays: 1,
    penaltyCapCents: 200000,
  });
  assert.equal(withinGrace, 0);
});

test("scenario 7 (grace-cap) picks ROAD because 1-day grace + $2,000 cap flips winner", () => {
  const scenario = getPolicyScenario("grace-cap");
  const result = evaluatePolicy(scenario);
  assert.equal(result.decision, PHASE1_EXPECTED["grace-cap"].decision);
  assert.equal(result.chosenRouteId, PHASE1_EXPECTED["grace-cap"].chosenRouteId);
  assert.equal(result.baselineCents, 200000);
});

test("SLA contract extraction fixtures (3 ground truth + 1 injection) all pass", () => {
  const results = evaluateContractExtractionFixtures();
  assert.equal(results.length, 4);
  for (const row of results) {
    assert.equal(row.pass, true, `Fixture ${row.id} failed`);
  }
});

test("validateExtractedSlaContract discards hallucinated quotes and blocks reroute", () => {
  const validated = validateExtractedSlaContract(
    {
      penalty_per_day: {
        valueUsd: 1500,
        quote: "This quote does not exist in the source text at all.",
        confidence: "high",
      },
      grace_days: {
        valueDays: 1,
        quote: "A 1-day grace period applies.",
        confidence: "high",
      },
      penalty_cap: {
        valueUsd: 2000,
        quote: "Capped at $2,000.",
        confidence: "high",
      },
      deadline_day: {
        valueDays: 5,
        quote: "Delivery by Day 5.",
        confidence: "low",
      },
      exclusions: [],
    },
    "Delivery by Day 5. A 1-day grace period applies. Capped at $2,000.",
    "ai",
  );

  assert.equal(validated.penalty_per_day.status, "needs_confirmation");
  assert.equal(validated.penalty_per_day.valueCents, null);
  assert.equal(validated.deadline_day.status, "needs_confirmation");
  assert.equal(validated.canProceedToReroute, false);
});
