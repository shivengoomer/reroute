import test from "node:test";
import assert from "node:assert/strict";
import { fetchRouteWeather } from "@/lib/route-weather";

test("route weather falls back to seeded fixture when Open-Meteo network fails", async () => {
  const failingFetch: typeof fetch = async () => {
    throw new Error("ENETUNREACH");
  };
  const result = await fetchRouteWeather(undefined, failingFetch);
  assert.equal(result.source, "fixture");
  assert.equal(result.corridor, "Rotterdam -> Munich");
  assert.equal(result.waypoints.length, 3);
  for (const wp of result.waypoints) {
    assert.equal(wp.source, "fixture");
    assert.ok(wp.fetched_at.length > 0);
    assert.ok(["normal", "advisory", "severe"].includes(wp.severity));
  }
});

test("route weather normalizes Open-Meteo response without raw API text", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify([
        { current: { weather_code: 63, wind_speed_10m: 44.2, precipitation: 4.5 } },
        { current: { weather_code: 2, wind_speed_10m: 15.0, precipitation: 0 } },
        { current: { weather_code: 0, wind_speed_10m: 10.4, precipitation: 0 } },
      ]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  const result = await fetchRouteWeather(undefined, mockFetch);
  assert.equal(result.source, "open-meteo");
  assert.equal(result.waypoints[0].waypoint, "Rotterdam");
  assert.equal(result.waypoints[0].severity, "advisory");
  assert.equal(result.waypoints[1].waypoint, "Frankfurt");
  assert.equal(result.waypoints[1].severity, "normal");
  assert.equal(result.waypoints[2].waypoint, "Munich");
  assert.equal(result.waypoints[2].condition, "Clear");
});

test("application weather never substitutes fixtures or another shipment corridor",async()=>{
 const {liveRouteWeather,shipmentCorridor,parseCorridor}=await import("../src/lib/live-route-signals");
 assert.equal(shipmentCorridor("Chennai Port","Hyderabad ICD"),"chennai-hyd");
 assert.equal(shipmentCorridor("Tokyo","Osaka"),null);
 assert.throws(()=>parseCorridor("unknown"));
 await assert.rejects(()=>liveRouteWeather("chennai-hyd",undefined,async()=>{throw new Error("offline");}),/unavailable/);
});
