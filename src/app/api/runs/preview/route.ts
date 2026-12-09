import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getAuthUserFromRequest, requirePermission } from "@/lib/auth";
import { beginRun, finishRun } from "@/lib/operations";
import { getScenario } from "@/data/scenarios";
import { buildPreview } from "@/lib/preview";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { scenarioId } = z
      .object({ scenarioId: z.string().min(1).max(100) })
      .strict()
      .parse(await readJson(request));
    const user = await getAuthUserFromRequest(request);
    const runId = `preview-${randomUUID()}`;
    if (!user)
      return Response.json(buildPreview(getScenario(scenarioId), runId));
    requirePermission(user, "write");
    const run = await beginRun(user, scenarioId, runId, "preview");
    const proposal = buildPreview(run.snapshot, runId);
    await finishRun(user, runId, { proposal });
    return Response.json(proposal);
  } catch (error) {
    return errorResponse(error);
  }
}
