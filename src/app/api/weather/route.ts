import { fetchRouteWeather } from "@/lib/route-weather";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const weather = await fetchRouteWeather(request.signal);
  return Response.json(weather, {
    headers: { "Cache-Control": "no-store" },
  });
}
