import { z } from "zod";
import { readMongoCache, writeMongoCache, type CachedEntry } from "./mongo-cache";

const REDIS_TIMEOUT_MS = 400;
const responseSchema = z.object({ result: z.unknown() });
const entrySchema = z.object({
  payload: z.unknown(),
  cachedAt: z.iso.datetime(),
});

// Only fixed public corridor data belongs in this shared cache.
type CorridorCacheKey = `weather:v1:${string}` | `osrm:geom:v1:${string}`;

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const endpoint = new URL(url);
    return endpoint.protocol === "https:" ? { endpoint, token } : null;
  } catch {
    return null;
  }
}

async function command(args: (string | number)[], signal?: AbortSignal) {
  const config = redisConfig();
  if (!config) return undefined;
  try {
    const timeout = AbortSignal.timeout(REDIS_TIMEOUT_MS);
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: JSON.stringify(args),
    });
    if (!response.ok) return undefined;
    const data = responseSchema.safeParse(await response.json());
    return data.success ? data.data.result : undefined;
  } catch {
    signal?.throwIfAborted();
    return undefined;
  }
}

function redisKey(key: CorridorCacheKey) {
  return `reroute:public:${key}`;
}

function storeRedis(
  key: CorridorCacheKey,
  payload: unknown,
  cachedAt: string,
  ttlMs: number,
  signal?: AbortSignal,
) {
  // Preserve the original expiry when promoting an entry from MongoDB.
  const remaining = Math.floor(ttlMs - (Date.now() - Date.parse(cachedAt)));
  if (!Number.isFinite(remaining) || remaining <= 0) return;
  return command(["SET", redisKey(key), JSON.stringify({ payload, cachedAt }), "PX", remaining], signal);
}

export async function readCorridorCache<T>(
  key: CorridorCacheKey,
  schema: z.ZodType<T>,
  ttlMs: number,
  signal?: AbortSignal,
): Promise<CachedEntry<T> | null> {
  signal?.throwIfAborted();
  const value = await command(["GET", redisKey(key)], signal);
  signal?.throwIfAborted();
  if (typeof value === "string") {
    try {
      const entry = entrySchema.safeParse(JSON.parse(value));
      if (entry.success) {
        const age = Date.now() - Date.parse(entry.data.cachedAt);
        const payload = schema.safeParse(entry.data.payload);
        if (payload.success && age >= 0 && age < ttlMs) {
          return {
            payload: payload.data,
            cachedAt: entry.data.cachedAt,
            minutesAgo: Math.round(age / 60_000),
          };
        }
      }
    } catch {
      // A malformed entry is a cache miss.
    }
  }

  const fallback = await readMongoCache<unknown>(key);
  signal?.throwIfAborted();
  if (!fallback) return null;
  const payload = schema.safeParse(fallback.payload);
  if (!payload.success) return null;
  if (value === null || typeof value === "string") {
    await storeRedis(key, payload.data, fallback.cachedAt, ttlMs, signal);
  }
  return { ...fallback, payload: payload.data };
}

export async function writeCorridorCache(
  key: CorridorCacheKey,
  payload: unknown,
  ttlMs: number,
) {
  await Promise.all([
    storeRedis(key, payload, new Date().toISOString(), ttlMs),
    writeMongoCache(key, payload, ttlMs),
  ]);
}
