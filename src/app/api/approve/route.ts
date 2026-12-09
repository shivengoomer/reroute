import { z } from "zod";
import { getScenario } from "@/data/scenarios";
import { compare } from "@/lib/policy";
import {
  assertExact,
  assertOrigin,
  sessionFor,
  sign,
  verify,
} from "@/lib/security";
import { errorResponse, readJson } from "@/lib/http";
const schema = z
  .object({
    proposalToken: z.string(),
    routeId: z.string(),
    costCents: z.number().int().nonnegative(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    if (process.env.PREVIEW_ONLY === "true")
      return errorResponse(
        new Error("Booking is disabled in this design preview."),
        503,
      );
    assertOrigin(request);
    const body = schema.parse(await readJson(request));
    const session = sessionFor(request);
    const proposal = verify(body.proposalToken, "proposal");
    assertExact(proposal, body.routeId, body.costCents, session);
    const chosen = compare(getScenario(proposal.scenarioId)).chosen;
    if (
      !chosen ||
      chosen.routeId !== body.routeId ||
      chosen.bookingCostCents !== body.costCents
    )
      throw new Error("Proposal is no longer eligible.");
    const expiry = Math.min(proposal.expiry, Date.now() + 120000);
    return Response.json({
      approvalToken: sign({
        ...proposal,
        kind: "approval",
        scope: "booking",
        expiry,
      }),
      expiresAt: new Date(expiry).toISOString(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
