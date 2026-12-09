import { publicScenarios } from "@/data/scenarios";
import { claims, sign } from "@/lib/security";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const response = Response.json({ scenarios: publicScenarios() });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set(
    "Set-Cookie",
    `reroute_session=${sign(claims("session", { expiry: Date.now() + 86400000 }))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`,
  );
  return response;
}
