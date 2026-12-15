import { z } from "zod";
import { readCorridorCache, writeCorridorCache } from "./corridor-cache";
import type { CorridorKey } from "./route-weather";
import { evaluatePolicy } from "./policy";
import type { PolicyResult, PolicyScenario } from "./schemas";

export const driveTimeSchema = z.object({
  corridor: z.string(),
  driveHours: z.number().positive(),
  distanceKm: z.number().positive(),
  source: z.enum(["osrm", "fixture"]),
  fetchedAt: z.string(),
});

export type DriveTimeResult = z.infer<typeof driveTimeSchema>;

const osrmResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        duration: z.number().positive(),
        distance: z.number().positive(),
      }),
    )
    .min(1),
});

// Public OSRM demo server coordinates: Rotterdam (4.4777, 51.9244) -> Munich (11.5820, 48.1351)
const OSRM_ROTTERDAM_MUNICH_URL =
  "https://router.project-osrm.org/route/v1/driving/4.4777,51.9244;11.5820,48.1351?overview=false";

export function fixtureDriveTime(
  fetchedAt = new Date().toISOString(),
): DriveTimeResult {
  return {
    corridor: "Rotterdam -> Munich",
    driveHours: 8.7,
    distanceKm: 832,
    source: "fixture",
    fetchedAt,
  };
}

export async function fetchPhysicalDriveHours(
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<DriveTimeResult> {
  const fetchedAt = new Date().toISOString();
  const timeoutSignal = AbortSignal.timeout(3000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  try {
    const res = await fetcher(OSRM_ROTTERDAM_MUNICH_URL, {
      method: "GET",
      signal: combinedSignal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return fixtureDriveTime(fetchedAt);
    }
    const raw: unknown = await res.json();
    const parsed = osrmResponseSchema.parse(raw);
    const route = parsed.routes[0];
    return driveTimeSchema.parse({
      corridor: "Rotterdam -> Munich",
      driveHours: Math.round((route.duration / 3600) * 10) / 10,
      distanceKm: Math.round(route.distance / 1000),
      source: "osrm",
      fetchedAt,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    return fixtureDriveTime(fetchedAt);
  }
}

export function checkRoadQuotePlausibility(args: {
  mode: string;
  etaDays: number;
  physicalDriveHours: number;
}): { plausible: boolean; reason?: string } {
  if (args.mode.toLowerCase() !== "road") {
    return { plausible: true };
  }
  const quotedHours = args.etaDays * 24;
  if (quotedHours < args.physicalDriveHours) {
    return {
      plausible: false,
      reason: `Implausible road transit: quoted ${args.etaDays}d (${quotedHours}h) is shorter than physical drive time (${args.physicalDriveHours}h).`,
    };
  }
  return { plausible: true };
}

const osrmGeometryResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        duration: z.number().positive(),
        distance: z.number().positive(),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      }),
    )
    .min(1),
});

const corridorGeometrySchema = z.object({
  corridorId: z.string(),
  coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
  driveHours: z.number().nonnegative(),
  truckHours: z.number().nonnegative(),
  distanceKm: z.number().nonnegative(),
  sourceKind: z.enum(["live", "cached", "fixture"]),
  cachedMinutesAgo: z.number().optional(),
  fetchedAt: z.iso.datetime(),
});

export type CorridorGeometryResult = z.infer<typeof corridorGeometrySchema>;

const CORRIDOR_COORDS: Record<
  string,
  {
    origin: [number, number];
    dest: [number, number];
    fallbackHours: number;
    fallbackKm: number;
  }
> = {
  "jnpt-blr": {
    origin: [72.9513, 18.9499],
    dest: [77.5946, 12.9716],
    fallbackHours: 17.5,
    fallbackKm: 984,
  },
  "mundra-ncr": {
    origin: [69.7213, 22.8395],
    dest: [77.209, 28.6139],
    fallbackHours: 19.2,
    fallbackKm: 1140,
  },
  "chennai-hyd": {
    origin: [80.2707, 13.0827],
    dest: [78.4867, 17.385],
    fallbackHours: 11.4,
    fallbackKm: 628,
  },
  "rtm-muc": {
    origin: [4.4777, 51.9244],
    dest: [11.582, 48.1351],
    fallbackHours: 8.7,
    fallbackKm: 832,
  },
};

const OSRM_FRESH_MINUTES = 6 * 60;
const OSRM_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function fetchCorridorGeometry(
  corridorId: CorridorKey,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<CorridorGeometryResult> {
  const spec = CORRIDOR_COORDS[corridorId] ?? CORRIDOR_COORDS["rtm-muc"];
  const cacheKey = `osrm:geom:v1:${corridorId}` as const;
  const cached =
    fetcher === fetch
      ? await readCorridorCache(cacheKey, corridorGeometrySchema, OSRM_CACHE_TTL_MS, signal)
      : null;
  signal?.throwIfAborted();
  const lastKnown =
    cached?.payload.sourceKind === "live" && cached.payload.corridorId === corridorId
      ? {
          ...cached.payload,
          sourceKind: "cached" as const,
          cachedMinutesAgo: cached.minutesAgo,
        }
      : null;
  if (lastKnown && lastKnown.cachedMinutesAgo < OSRM_FRESH_MINUTES)
    return lastKnown;

  const fetchedAt = new Date().toISOString();
  const timeoutSignal = AbortSignal.timeout(6000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const url = `https://router.project-osrm.org/route/v1/driving/${spec.origin[0]},${spec.origin[1]};${spec.dest[0]},${spec.dest[1]}?overview=simplified&geometries=geojson`;
  try {
    const res = await fetcher(url, {
      method: "GET",
      signal: combinedSignal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`OSRM returned HTTP ${res.status}`);
    const raw: unknown = await res.json();
    const parsed = osrmGeometryResponseSchema.parse(raw);
    const route = parsed.routes[0];
    const driveHours = Math.round((route.duration / 3600) * 10) / 10;
    const result: CorridorGeometryResult = {
      corridorId,
      coordinates: route.geometry.coordinates,
      driveHours,
      truckHours: Math.round(driveHours * 1.3 * 10) / 10,
      distanceKm: Math.round(route.distance / 1000),
      sourceKind: "live",
      fetchedAt,
    };
    if (fetcher === fetch) {
      await writeCorridorCache(cacheKey, result, OSRM_CACHE_TTL_MS);
    }
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (lastKnown) return lastKnown;
    return {
      corridorId,
      coordinates: [spec.origin, spec.dest],
      driveHours: spec.fallbackHours,
      truckHours: Math.round(spec.fallbackHours * 1.3 * 10) / 10,
      distanceKm: spec.fallbackKm,
      sourceKind: "fixture",
      fetchedAt,
    };
  }
}

export function evaluatePolicyWithPlausibility(
  scenario: PolicyScenario,
  physicalDriveHours: number,
): PolicyResult {
  const annotatedRoutes = scenario.routes.map((route) => {
    const check = checkRoadQuotePlausibility({
      mode: route.mode,
      etaDays: route.etaDays,
      physicalDriveHours,
    });
    return {
      ...route,
      plausible: check.plausible,
      implausibleReason: check.reason,
    };
  });

  return evaluatePolicy({
    ...scenario,
    routes: annotatedRoutes,
  });
}
