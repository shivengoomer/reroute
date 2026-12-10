import { z } from "zod";

export const weatherSeveritySchema = z.enum(["normal", "advisory", "severe"]);
export type WeatherSeverity = z.infer<typeof weatherSeveritySchema>;

export const waypointWeatherSchema = z.object({
  waypoint: z.string(),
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
});

export type RouteWeatherResult = z.infer<typeof routeWeatherSchema>;

const CORRIDOR_WAYPOINTS = [
  { waypoint: "Rotterdam", latitude: 51.9244, longitude: 4.4777 },
  { waypoint: "Frankfurt", latitude: 50.1109, longitude: 8.6821 },
  { waypoint: "Munich", latitude: 48.1351, longitude: 11.582 },
] as const;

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

export function fixtureRouteWeather(fetchedAt = new Date().toISOString()): RouteWeatherResult {
  const waypoints: WaypointWeather[] = [
    {
      waypoint: "Rotterdam",
      condition: "Rain & crosswinds",
      severity: "advisory",
      windKmh: 38,
      precipitationMm: 2.4,
      fetched_at: fetchedAt,
      source: "fixture",
    },
    {
      waypoint: "Frankfurt",
      condition: "Partly cloudy",
      severity: "normal",
      windKmh: 18,
      precipitationMm: 0,
      fetched_at: fetchedAt,
      source: "fixture",
    },
    {
      waypoint: "Munich",
      condition: "Clear",
      severity: "normal",
      windKmh: 14,
      precipitationMm: 0,
      fetched_at: fetchedAt,
      source: "fixture",
    },
  ];
  return {
    corridor: "Rotterdam -> Munich",
    waypoints,
    fetched_at: fetchedAt,
    source: "fixture",
  };
}

export async function fetchRouteWeather(
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<RouteWeatherResult> {
  const fetchedAt = new Date().toISOString();
  const timeoutSignal = AbortSignal.timeout(3000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const latitudes = CORRIDOR_WAYPOINTS.map((w) => w.latitude).join(",");
  const longitudes = CORRIDOR_WAYPOINTS.map((w) => w.longitude).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitudes}&longitude=${longitudes}&current=weather_code,wind_speed_10m,precipitation`;

  try {
    const res = await fetcher(url, {
      method: "GET",
      signal: combinedSignal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return fixtureRouteWeather(fetchedAt);
    }
    const rawJson: unknown = await res.json();
    const parsed = openMeteoResponseSchema.parse(rawJson);
    if (parsed.length < CORRIDOR_WAYPOINTS.length) {
      return fixtureRouteWeather(fetchedAt);
    }

    const waypoints: WaypointWeather[] = CORRIDOR_WAYPOINTS.map((wp, idx) => {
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
        condition: mapped.condition,
        severity: mapped.severity,
        windKmh,
        precipitationMm,
        fetched_at: fetchedAt,
        source: "open-meteo",
      };
    });

    return routeWeatherSchema.parse({
      corridor: "Rotterdam -> Munich",
      waypoints,
      fetched_at: fetchedAt,
      source: "open-meteo",
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    return fixtureRouteWeather(fetchedAt);
  }
}
