import { z } from "zod";
import {
  assertExact,
  assertOrigin,
  claims,
  sessionFor,
  verify,
} from "@/lib/security";
import { connectTools } from "@/lib/mcp-client";
import { errorResponse, readJson } from "@/lib/http";
const schema = z
  .object({
    approvalToken: z.string(),
    routeId: z.string(),
    costCents: z.number().int().nonnegative(),
  })
  .strict();
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    if (process.env.PREVIEW_ONLY === "true")
      return errorResponse(
        new Error("Booking is disabled in this design preview."),
        503,
      );
    assertOrigin(request);
    const input = schema.parse(await readJson(request));
    const approved = verify(input.approvalToken, "approval");
    assertExact(approved, input.routeId, input.costCents, sessionFor(request));
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(20000),
    ]);
    const client = await connectTools(
      new URL(request.url).origin,
      claims("mcp", { ...approved, kind: "mcp", scope: "booking" }),
      signal,
    );
    try {
      return Response.json(await client.call("book_reroute", input));
    } finally {
      await client.close();
    }
  } catch (error) {
    return errorResponse(error);
  }
}
