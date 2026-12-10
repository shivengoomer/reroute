import { z } from "zod";
import { readMongoCache, writeMongoCache } from "./mongo-cache";

export const geocodeResultSchema = z.object({
  displayName: z.string(),
  lat: z.number(),
  lon: z.number(),
  sourceKind: z.enum(["live", "cached", "fixture"]),
  cachedMinutesAgo: z.number().optional(),
});

export type GeocodeResult = z.infer<typeof geocodeResultSchema>;

const nominatimItemSchema = z.object({
  display_name: z.string(),
  lat: z.string(),
  lon: z.string(),
});

const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;

export async function searchLocationsNominatim(
  query: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cacheKey = `geocode:${trimmed.toLowerCase()}`;
  const cached = await readMongoCache<GeocodeResult[]>(cacheKey);
  if (cached) {
    return cached.payload.map((item) => ({
      ...item,
      sourceKind: "cached" as const,
      cachedMinutesAgo: cached.minutesAgo,
    }));
  }

  const timeoutSignal = AbortSignal.timeout(3000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(trimmed)}`;
  try {
    const res = await fetcher(url, {
      method: "GET",
      signal: combinedSignal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Reroute-Logistics-Agent/1.0 (nebula9-takehome)",
      },
    });
    if (!res.ok) return [];
    const raw: unknown = await res.json();
    const items = z.array(nominatimItemSchema).parse(raw);
    const normalized: GeocodeResult[] = items.map((it) => ({
      displayName: it.display_name,
      lat: Number(it.lat),
      lon: Number(it.lon),
      sourceKind: "live" as const,
    }));
    if (normalized.length > 0) {
      await writeMongoCache(cacheKey, normalized, GEOCODE_TTL_MS);
    }
    return normalized;
  } catch (error) {
    if (signal?.aborted) throw error;
    return [];
  }
}
