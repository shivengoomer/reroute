import { z } from "zod";
import {
  getAuthUserFromRequest,
  requireUser,
  requirePermission,
} from "@/lib/auth";
import {
  createShipment,
  listShipments,
  scenarioToInput,
} from "@/lib/operations";
import { shipmentInputSchema } from "@/lib/saas-contracts";
import { assertOrigin } from "@/lib/security";
import { getScenario } from "@/data/scenarios";
import { readJson, errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await getAuthUserFromRequest(request);
    return Response.json({
      shipments: await listShipments(user),
      mode: user ? "workspace" : "demo",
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
    const example = z
      .object({
        exampleId: z.enum([
          "express",
          "hold",
          "budget",
          "injection",
          "failure",
          "priority",
        ]),
      })
      .strict()
      .safeParse(raw);
    const input = example.success
      ? scenarioToInput(getScenario(example.data.exampleId))
      : shipmentInputSchema.parse(raw);
    return Response.json(
      {
        shipment: await createShipment(
          user,
          input,
          example.success ? "example" : "workspace",
        ),
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
