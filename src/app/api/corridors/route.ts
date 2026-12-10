import { fetchCorridorGeometry } from "@/lib/route-plausibility";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "jnpt-blr";
  const result = await fetchCorridorGeometry(id, request.signal);
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
