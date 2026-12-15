import { z } from "zod";
import { readCorridorCache, writeCorridorCache } from "./corridor-cache";

export const weatherSeveritySchema = z.enum(["normal", "advisory", "severe"]);
export type WeatherSeverity = z.infer<typeof weatherSeveritySchema>;

export const waypointWeatherSchema = z.object({
  waypoint: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  condition: z.string(),
  severity: weatherSeveritySchema,
  windKmh: z.number(),
  precipitationMm: z.number(),
  fetched_at: z.string(),
  source: z.enum(["open-meteo", "fixture"]),
});

export type WaypointWeather = z.infer<typeof waypointWeatherSchema>;

export const routeWeatherSchema = z.object({
  corridor: z.string(),
  waypoints: z.array(waypointWeatherSchema).min(1).max(4),
  fetched_at: z.string(),
  source: z.enum(["open-meteo", "fixture"]),
  sourceKind: z.enum(["live", "cached", "fixture"]).optional(),
  cachedMinutesAgo: z.number().optional(),
});

export type RouteWeatherResult = z.infer<typeof routeWeatherSchema>;

export type CorridorKey = "rtm-muc" | "jnpt-blr" | "mundra-ncr" | "chennai-hyd";

const CORRIDOR_CONFIG: Record<
  CorridorKey,
  {
    label: string;
    waypoints: readonly { waypoint: string; latitude: number; longitude: number }[];
  }
> = {
  "rtm-muc": {
    label: "Rotterdam -> Munich",
    waypoints: [
      { waypoint: "Rotterdam", latitude: 51.9244, longitude: 4.4777 },
      { waypoint: "Frankfurt", latitude: 50.1109, longitude: 8.6821 },
      { waypoint: "Munich", latitude: 48.1351, longitude: 11.582 },
    ],
  },
  "jnpt-blr": {
    label: "JNPT (Nhava Sheva) -> Bengaluru",
    waypoints: [
      { waypoint: "JNPT (Mumbai)", latitude: 18.9499, longitude: 72.9513 },
      { waypoint: "Pune", latitude: 18.5204, longitude: 73.8567 },
      { waypoint: "Bengaluru", latitude: 12.9716, longitude: 77.5946 },
    ],
  },
  "mundra-ncr": {
    label: "Mundra Port -> Delhi NCR",
    waypoints: [
      { waypoint: "Mundra", latitude: 22.8395, longitude: 69.7213 },
      { waypoint: "Jaipur", latitude: 26.9124, longitude: 75.7873 },
      { waypoint: "Delhi NCR", latitude: 28.6139, longitude: 77.209 },
    ],
  },
  "chennai-hyd": {
    label: "Chennai Port -> Hyderabad",
    waypoints: [
      { waypoint: "Chennai", latitude: 13.0827, longitude: 80.2707 },
      { waypoint: "Nellore", latitude: 14.4426, longitude: 79.9865 },
      { waypoint: "Hyderabad", latitude: 17.385, longitude: 78.4867 },
    ],
  },
};

const WEATHER_TTL_MS = 30 * 60 * 1000;

const openMeteoItemSchema = z.object({
  current: z.object({
    weather_code: z.number(),
    wind_speed_10m: z.number().default(0),
    precipitation: z.number().default(0),
  }),
});

const openMeteoResponseSchema = z.union([
  z.array(openMeteoItemSchema),
  openMeteoItemSchema.transform((item) => [item]),
]);

function mapWmoWeather(
  code: number,
  windKmh: number,
  precipitationMm: number,
): { condition: string; severity: WeatherSeverity } {
  if (code >= 95 || windKmh >= 65 || precipitationMm >= 12) {
    return { condition: "Storm / high wind", severity: "severe" };
  }
  if (code >= 71 && code <= 86) {
    return { condition: "Snow / sleet", severity: "advisory" };
  }
  if ((code >= 51 && code <= 67) || precipitationMm >= 2 || windKmh >= 40) {
    return { condition: "Rain & crosswinds", severity: "advisory" };
  }
  if (code === 45 || code === 48) {
    return { condition: "Dense fog", severity: "advisory" };
  }
  if (code >= 1 && code <= 3) {
    return { condition: "Partly cloudy", severity: "normal" };
  }
  return { condition: "Clear", severity: "normal" };
}

export function fixtureRouteWeather(
  fetchedAt = new Date().toISOString(),
  corridorKey: CorridorKey = "rtm-muc",
): RouteWeatherResult {
  const cfg = CORRIDOR_CONFIG[corridorKey];
  const waypoints: WaypointWeather[] = cfg.waypoints.map((wp, idx) => ({
    waypoint: wp.waypoint,
    latitude: wp.latitude,
    longitude: wp.longitude,
    condition: idx === 0 ? "Rain & crosswinds" : idx === 1 ? "Partly cloudy" : "Clear",
    severity: idx === 0 ? "advisory" : "normal",
    windKmh: idx === 0 ? 38 : idx === 1 ? 18 : 14,
    precipitationMm: idx === 0 ? 2.4 : 0,
    fetched_at: fetchedAt,
    source: "fixture",
  }));
  return {
    corridor: cfg.label,
    waypoints,
    fetched_at: fetchedAt,
    source: "fixture",
    sourceKind: "fixture",
  };
}

export async function fetchRouteWeather(
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
  corridorKey: CorridorKey = "rtm-muc",
): Promise<RouteWeatherResult> {
  const cacheKey = `weather:v1:${corridorKey}` as const;
  if (fetcher === fetch) {
    const cached = await readCorridorCache(cacheKey, routeWeatherSchema, WEATHER_TTL_MS, signal);
    if (cached?.payload.source === "open-meteo" && cached.payload.sourceKind !== "fixture") {
      return {
        ...cached.payload,
        sourceKind: "cached",
        cachedMinutesAgo: cached.minutesAgo,
      };
    }
  }

  const cfg = CORRIDOR_CONFIG[corridorKey];
  const fetchedAt = new Date().toISOString();
  const timeoutSignal = AbortSignal.timeout(3000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const latitudes = cfg.waypoints.map((w) => w.latitude).join(",");
  const longitudes = cfg.waypoints.map((w) => w.longitude).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitudes}&longitude=${longitudes}&current=weather_code,wind_speed_10m,precipitation`;

  try {
    const res = await fetcher(url, {
      method: "GET",
      signal: combinedSignal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return fixtureRouteWeather(fetchedAt, corridorKey);
    }
    const rawJson: unknown = await res.json();
    const parsed = openMeteoResponseSchema.parse(rawJson);
    if (parsed.length < cfg.waypoints.length) {
      return fixtureRouteWeather(fetchedAt, corridorKey);
    }

    const waypoints: WaypointWeather[] = cfg.waypoints.map((wp, idx) => {
      const current = parsed[idx].current;
      const windKmh = Math.round(current.wind_speed_10m * 10) / 10;
      const precipitationMm = Math.round(current.precipitation * 10) / 10;
      const mapped = mapWmoWeather(
        current.weather_code,
        windKmh,
        precipitationMm,
      );
      return {
        waypoint: wp.waypoint,
        latitude: wp.latitude,
        longitude: wp.longitude,
        condition: mapped.condition,
        severity: mapped.severity,
        windKmh,
        precipitationMm,
        fetched_at: fetchedAt,
        source: "open-meteo",
      };
    });

    const result = routeWeatherSchema.parse({
      corridor: cfg.label,
      waypoints,
      fetched_at: fetchedAt,
      source: "open-meteo",
      sourceKind: "live",
    });

    if (fetcher === fetch) {
      await writeCorridorCache(cacheKey, result, WEATHER_TTL_MS);
    }
    return result;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    return fixtureRouteWeather(fetchedAt, corridorKey);
  }
}
