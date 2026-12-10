import { systemChecks } from "@/lib/system-checks";
import { assertOrigin } from "@/lib/security";
import { errorResponse } from "@/lib/http";
import { requireUser, requirePermission } from "@/lib/auth";
export async function GET(request: Request) {
  try { await requireUser(request);
  return Response.json(
    { checks: await systemChecks() },
    { headers: { "Cache-Control": "no-store" } },
  );
  } catch(error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    return Response.json({ checks: await systemChecks(true) });
  } catch (error) {
    return errorResponse(error);
  }
}
