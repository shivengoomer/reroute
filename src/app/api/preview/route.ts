import { getScenario } from "@/data/scenarios";
import { buildPreview } from "@/lib/preview";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getShipment, shipmentScenario } from "@/lib/operations";
import { database } from "@/lib/database";
import { errorResponse, ServiceError } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("scenarioId") ?? "express";
    const user = await getAuthUserFromRequest(request);
    let scenario;
    if (user) {
      const doc = await (
        await database()
      ).shipments.findOne({ _id: id, workspaceId: user.workspaceId });
      if (doc) {
        if (doc.status === "archived")
          throw new ServiceError("Archived shipment cannot be analyzed.", 409);
        scenario = shipmentScenario(doc);
      } else scenario = getScenario(id);
    } else {
      await getShipment(id, null);
      scenario = getScenario(id);
    }
    return Response.json(buildPreview(scenario), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
