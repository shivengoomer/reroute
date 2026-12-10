import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { confirmIntake } from "@/lib/intake-service";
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
    const input = z
      .object({
        expectedVersion: z.number().int().positive(),
        factsConfirmed: z.literal(true),
      })
      .strict()
      .parse(await readJson(request));
    return Response.json(
      {
        shipment: await confirmIntake(
          user,
          (await context.params).id,
          input.expectedVersion,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
