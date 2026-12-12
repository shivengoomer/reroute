import { practiceCases } from "@/data/practice-cases";
import { requirePermission, requireUser } from "@/lib/auth";
import { errorResponse, ServiceError } from "@/lib/http";
import { createShipment } from "@/lib/operations";
import { shipmentInputSchema } from "@/lib/saas-contracts";
import { assertOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");

    const key = new URL(request.url).searchParams.get("case");
    const selected = key === null ? practiceCases : practiceCases.filter((example) => example.key === key);
    if (!selected.length) throw new ServiceError("That walkthrough could not be found.", 404);

    const cases = [];
    for (const example of selected) {
      cases.push(await createShipment(
        user,
        shipmentInputSchema.parse(example.input),
        "workspace",
        `practice-${example.key}-${user.workspaceId}`,
      ));
    }
    return Response.json({ cases });
  } catch (error) {
    return errorResponse(error);
  }
}
