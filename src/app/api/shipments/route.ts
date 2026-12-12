import {
  requireUser,
  requirePermission,
} from "@/lib/auth";
import {
  createShipment,
  listShipments,
  listShipmentMapPage,
} from "@/lib/operations";
import { shipmentInputSchema, shipmentMapPageSchema } from "@/lib/saas-contracts";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const query = new URL(request.url).searchParams;
    if (query.get("view") === "map") {
      return Response.json(shipmentMapPageSchema.parse(await listShipmentMapPage(user, query.get("after"))), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    return Response.json({
      shipments: await listShipments(user),
      mode: "workspace",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const raw = await readJson(request);
    const input = shipmentInputSchema.parse(raw);
    return Response.json(
      {
        shipment: await createShipment(
          user,
          input,
          "workspace",
        ),
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
