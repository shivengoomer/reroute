import { z } from "zod";
import {
  getAuthUserFromRequest,
  requireUser,
  requirePermission,
} from "@/lib/auth";
import { getShipment, updateShipment } from "@/lib/operations";
import { shipmentInputSchema } from "@/lib/saas-contracts";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
type Params = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Params) {
  try {
    return Response.json({
      shipment: await getShipment(
        (await context.params).id,
        await getAuthUserFromRequest(request),
      ),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(request: Request, context: Params) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const { expectedVersion, ...input } = z
      .object({
        expectedVersion: z.number().int().positive(),
        ...shipmentInputSchema.shape,
      })
      .strict()
      .parse(await readJson(request));
    return Response.json({
      shipment: await updateShipment(
        user,
        (await context.params).id,
        expectedVersion,
        shipmentInputSchema.parse(input),
      ),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
