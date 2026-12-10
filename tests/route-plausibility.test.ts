import test from "node:test";
import assert from "node:assert/strict";
import { fetchPhysicalDriveHours } from "@/lib/route-plausibility";
import { runPlausibilityEval } from "@/evals/plausibility-eval";

test("OSRM drive-time check falls back to seeded fixture on network error", async () => {
  const failingFetch: typeof fetch = async () => {
    throw new Error("ECONNREFUSED");
  };
  const res = await fetchPhysicalDriveHours(undefined, failingFetch);
  assert.equal(res.source, "fixture");
  assert.equal(res.driveHours, 8.7);
  assert.equal(res.distanceKm, 832);
});

test("OSRM drive-time check normalizes duration and distance from OSRM response", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        code: "Ok",
        routes: [{ duration: 31680, distance: 834200 }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  const res = await fetchPhysicalDriveHours(undefined, mockFetch);
  assert.equal(res.source, "osrm");
  assert.equal(res.driveHours, 8.8);
  assert.equal(res.distanceKm, 834);
});

test("plausibility eval flags implausible road quote, keeps it visible, and excludes it from recommendation", () => {
  const evalRow = runPlausibilityEval();
  assert.equal(evalRow.pass, true);
  assert.equal(evalRow.chosenRouteId, "AIR");
  assert.equal(evalRow.flaggedRouteId, "ROAD-FAKE");
  assert.ok(evalRow.implausibleReason?.includes("8.7h"));
});
