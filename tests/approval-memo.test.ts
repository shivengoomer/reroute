import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDeterministicApprovalMemo,
  verifyMemoNumbersAgainstServer,
} from "@/lib/approval-memo";
import { evaluatePolicy } from "@/lib/policy";
import { getPolicyScenario } from "@/data/scenarios";
import { fixtureRouteWeather } from "@/lib/route-weather";

test("approval memo contains only numbers present in server policy output and evidence", () => {
  const scenario = getPolicyScenario("express");
  const policyResult = evaluatePolicy(scenario);
  const input = {
    shipmentRef: "SHP-2048",
    policyResult,
    weather: fixtureRouteWeather("2026-12-10T10:00:00Z"),
    citedClauses: ["Late penalty is $1,500 per day."],
  };

  const memo = buildDeterministicApprovalMemo(input);
  const check = verifyMemoNumbersAgainstServer(memo, input);
  assert.equal(check.valid, true, `Unexpected numbers: ${check.unexpectedNumbers.join(", ")}`);
  assert.ok(memo.includes("AIR"));
  assert.ok(memo.includes("$3,800"));
});

test("verifyMemoNumbersAgainstServer rejects any ungrounded number invented in memo text", () => {
  const scenario = getPolicyScenario("express");
  const policyResult = evaluatePolicy(scenario);
  const input = {
    shipmentRef: "SHP-2048",
    policyResult,
  };

  const fabricated =
    "Recommend AIR for $3,800, which also saves an extra $999 in fuel surcharges.";
  const check = verifyMemoNumbersAgainstServer(fabricated, input);
  assert.equal(check.valid, false);
  assert.deepEqual(check.unexpectedNumbers, ["999"]);
});
