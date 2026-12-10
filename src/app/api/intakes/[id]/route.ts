import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { getIntake, saveIntake } from "@/lib/intake-service";
import { intakeValuesSchema } from "@/lib/intake-contracts";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    return Response.json(
      {
        intake: await getIntake(
          await requireUser(request),
          (await context.params).id,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(request: Request, context: Context) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const data = z
      .object({
        expectedVersion: z.number().int().positive(),
        values: intakeValuesSchema,
      })
      .strict()
      .parse(await readJson(request));
    return Response.json(
      {
        intake: await saveIntake(
          user,
          (await context.params).id,
          data.expectedVersion,
          data.values,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
