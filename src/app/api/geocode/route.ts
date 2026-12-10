import { searchLocationsNominatim } from "@/lib/geocoding";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return Response.json({ results: [] });
  }
  const results = await searchLocationsNominatim(q, request.signal);
  return Response.json(
    { results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
