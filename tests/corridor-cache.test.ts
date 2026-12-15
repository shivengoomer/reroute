import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { z } from "zod";
import { readCorridorCache, writeCorridorCache } from "../src/lib/corridor-cache";

const endpoint = "https://redis.example.test";
const key = "weather:v1:rtm-muc";
const redisKey = `reroute:public:${key}`;
const ttl = 60_000;
const schema = z.object({ source: z.literal("open-meteo") });
const payload = { source: "open-meteo" };
const envKeys = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "MONGODB_URI"] as const;
const originalEnv = envKeys.map(key => [key, process.env[key]] as const);

beforeEach(() => {
  process.env.UPSTASH_REDIS_REST_URL = endpoint;
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  delete process.env.MONGODB_URI;
});

afterEach(() => {
  for (const [name, value] of originalEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("uses Redis REST to write a namespaced TTL and read back validated data", async context => {
  let stored: string | null = null;
  const fetchMock = context.mock.method(globalThis, "fetch", async (url: URL | RequestInfo, options?: RequestInit) => {
    assert.equal(String(url), endpoint + "/");
    assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer test-token");
    const args = JSON.parse(String(options?.body));
    assert.equal(args[1], redisKey);
    if (args[0] === "SET") {
      assert.equal(args[3], "PX");
      assert.ok(args[4] > 0 && args[4] <= ttl);
      stored = args[2];
      return Response.json({ result: "OK" });
    }
    assert.equal(args[0], "GET");
    return Response.json({ result: stored });
  });

  await writeCorridorCache(key, payload, ttl);
  const entry = await readCorridorCache(key, schema, ttl);
  assert.deepEqual(entry?.payload, payload);
  assert.equal(entry?.minutesAgo, 0);
  assert.equal(fetchMock.mock.callCount(), 2);
});

test("treats expired, incompatible, and unavailable Redis values as misses", async context => {
  const responses = [
    Response.json({ result: JSON.stringify({ payload, cachedAt: new Date(Date.now() - ttl - 1000).toISOString() }) }),
    Response.json({ result: JSON.stringify({ payload: { source: "fixture" }, cachedAt: new Date().toISOString() }) }),
    Response.json({ error: "unavailable" }, { status: 503 }),
  ];
  const fetchMock = context.mock.method(globalThis, "fetch", async () => {
    const response = responses.shift();
    assert.ok(response);
    return response;
  });
  for (let i = 0; i < 3; i++) {
    assert.equal(await readCorridorCache(key, schema, ttl), null);
  }
  assert.equal(fetchMock.mock.callCount(), 3);
});

test("skips Redis without credentials and respects an aborted request", async context => {
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const fetchMock = context.mock.method(globalThis, "fetch");
  assert.equal(await readCorridorCache(key, schema, ttl), null);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(readCorridorCache(key, schema, ttl, controller.signal), { name: "AbortError" });
  assert.equal(fetchMock.mock.callCount(), 0);
});
