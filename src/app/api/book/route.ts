import { z } from "zod";
import {
  claims,
  verify,
  assertExact,
  assertOrigin,
  sessionFor,
} from "@/lib/security";
import { requireUser, requirePermission } from "@/lib/auth";
import { getRun, assertRunCurrent, recordBooking } from "@/lib/operations";
import { database } from "@/lib/database";
import { connectTools } from "@/lib/mcp-client";
import { bookingSchema } from "@/lib/contracts";
import { readJson, errorResponse, ServiceError } from "@/lib/http";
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
    assertOrigin(request);
    if (process.env.PREVIEW_ONLY === "true")
      throw new ServiceError("Booking is disabled in preview mode.", 503);
    const body = schema.parse(await readJson(request));
    const approved = verify(body.approvalToken, "approval");
    assertExact(approved, body.routeId, body.costCents, sessionFor(request));
    const user = await requireUser(request);
    if (approved.workspaceId !== user.workspaceId) throw new ServiceError("This quote does not belong to your workspace.",403);
    const run = user ? await getRun(user, approved.runId) : null;
    if (user && run) {
      requirePermission(user, "approve");
      if (
        user.workspaceId !== approved.workspaceId ||
        run.shipmentVersion !== approved.revision
      )
        throw new ServiceError("The approved quote is no longer valid.", 403);
      await assertRunCurrent(user, run);
      if (run.booking) return Response.json(run.booking);
      const stored = await (
        await database()
      ).approvals.findOne({
        _id: run._id,
        workspaceId: user.workspaceId,
        routeId: body.routeId,
        costCents: body.costCents,
        expiresAt: { $gt: new Date() },
      });
      if (!stored)
        throw new ServiceError(
          "Explicit approval is required before booking.",
          403,
        );
    }
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(20000),
    ]);
    const client = await connectTools(
      new URL(request.url).origin,
      claims("mcp", { ...approved, kind: "mcp", scope: "booking" }),
      signal,
    );
    let booking;
    try {
      booking = bookingSchema.parse(await client.call("book_reroute", body));
    } finally {
      await client.close();
    }
    if (user && run) await recordBooking(user, run, booking);
    return Response.json(booking, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
