import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { updateShipment } from "@/lib/operations";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const body = z
      .object({ expectedVersion: z.number().int().positive() })
      .strict()
      .parse(await readJson(request));
    return Response.json({
      shipment: await updateShipment(
        user,
        (await context.params).id,
        body.expectedVersion,
      ),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
