import { z } from "zod";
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
