import { publicScenarios } from "@/data/scenarios";
import { claims, sign, sessionFor } from "@/lib/security";
import { getAuthUserFromRequest } from "@/lib/auth";
import { database } from "@/lib/database";
import { shipmentScenario } from "@/lib/operations";
import { errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await getAuthUserFromRequest(request);
    const privateScenarios = user
      ? (
          await (
            await database()
          ).shipments
            .find({
              workspaceId: user.workspaceId,
              status: { $nin: ["archived", "booked"] },
            })
            .limit(200)
            .toArray()
        ).map(shipmentScenario)
      : [];
    const response = Response.json(
      { scenarios: [...privateScenarios, ...publicScenarios()] },
      { headers: { "Cache-Control": "no-store" } },
    );
    try {
      sessionFor(request);
    } catch {
      response.headers.set(
        "Set-Cookie",
        `reroute_session=${sign(claims("session", { expiry: Date.now() + 86400000 }))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`,
      );
    }
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
