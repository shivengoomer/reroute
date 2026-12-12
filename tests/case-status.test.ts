import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionCase, caseStatusSchema } from "../src/lib/case-status";

test("a case progresses from draft to booked with an explicit approval", () => {
  const flow = caseStatusSchema.options.filter((status) => status !== "REJECTED");
  for (let index = 1; index < flow.length; index++) {
    assert.ok(canTransitionCase(flow[index - 1], flow[index]));
  }
  assert.ok(canTransitionCase("PENDING_APPROVAL", "REJECTED"));
  assert.ok(canTransitionCase("REJECTED", "ANALYZED"));
  assert.ok(canTransitionCase("ANALYZED", "DRAFT"));
});

test("cases cannot skip verification or approval, or rebook", () => {
  assert.equal(canTransitionCase("DRAFT", "ANALYZED"), false);
  assert.equal(canTransitionCase("PENDING_APPROVAL", "BOOKED"), false);
  assert.equal(canTransitionCase("REJECTED", "BOOKED"), false);
  for (const status of caseStatusSchema.options) assert.equal(canTransitionCase("BOOKED", status), false);
});
