import test from "node:test";
import assert from "node:assert/strict";
import { safeNextPath, safeCsvCell } from "../src/frontend/safe-values";
import { shipmentInputSchema } from "../src/lib/saas-contracts";
import { scenarioToInput } from "../src/lib/operations";
import { getScenario } from "../src/data/scenarios";
test("post-login redirects stay inside the app", () => {
  for (const path of [
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/login",
    "/auth",
    "/\n/evil.test",
  ])
    assert.equal(safeNextPath(path), "/dashboard");
  assert.equal(
    safeNextPath("/console?scenario=express"),
    "/console?scenario=express",
  );
});
test("CSV export neutralizes formulas and quotes delimiters", () => {
  assert.equal(safeCsvCell("=1+1"), "'=1+1");
  assert.equal(safeCsvCell("  @SUM(1)"), "'  @SUM(1)");
  assert.equal(safeCsvCell("Example, Inc."), '"Example, Inc."');
  assert.equal(safeCsvCell("ordinary value"), "ordinary value");
});
test("shipments reject duplicate route IDs, fractional money and injected authority", () => {
  const input = scenarioToInput(getScenario("express"));
  assert.ok(shipmentInputSchema.safeParse(input).success);
  assert.equal(
    shipmentInputSchema.safeParse({ ...input, budgetCapCents: 1.5 }).success,
    false,
  );
  assert.equal(
    shipmentInputSchema.safeParse({ ...input, workspaceId: "another-tenant" })
      .success,
    false,
  );
  assert.equal(
    shipmentInputSchema.safeParse({
      ...input,
      routes: [input.routes[0], input.routes[0]],
    }).success,
    false,
  );
});

import { assertOrigin } from "../src/lib/security";
test("proxy actions allow only the configured public origin and reject spoofed forwarded hosts", () => {
  const previous = process.env.APP_URL;
  try {
    process.env.APP_URL = "https://reroute.example";
    assert.doesNotThrow(() =>
      assertOrigin(
        new Request("http://localhost:3201/api/runs/preview", {
          headers: { Origin: "https://reroute.example" },
        }),
      ),
    );
    assert.throws(() =>
      assertOrigin(
        new Request("http://localhost:3201/api/runs/preview", {
          headers: {
            Origin: "https://attacker.example",
            "x-forwarded-host": "attacker.example",
          },
        }),
      ),
    );
  } finally {
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  }
});
