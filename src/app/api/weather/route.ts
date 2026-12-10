import { fetchRouteWeather, type CorridorKey } from "@/lib/route-weather";

export const runtime = "nodejs";

const VALID_CORRIDORS = new Set<CorridorKey>([
  "rtm-muc",
  "jnpt-blr",
  "mundra-ncr",
  "chennai-hyd",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawCorridor = searchParams.get("corridor") as CorridorKey | null;
  const corridor: CorridorKey =
    rawCorridor && VALID_CORRIDORS.has(rawCorridor) ? rawCorridor : "rtm-muc";
  const weather = await fetchRouteWeather(request.signal, fetch, corridor);
  return Response.json(weather, {
    headers: { "Cache-Control": "no-store" },
  });
}
