import { modelRoutes, providerStatus } from "@/lib/model-router";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { checkRateLimit } from "@vercel/firewall";
import { startActiveObservation } from "@langfuse/tracing";
import { pauseRunForInput } from "@/lib/workflow-service";
import { runAgent } from "@/lib/agent";
import { assertOrigin, sessionFor } from "@/lib/security";
import { requireUser, requirePermission } from "@/lib/auth";
import { beginRun, finishRun } from "@/lib/operations";
import { errorResponse, readJson, ServiceError } from "@/lib/http";
import type { AgentEvent } from "@/lib/contracts";
export const runtime = "nodejs";
export const maxDuration = 240;
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    const { scenarioId } = z
      .object({ scenarioId: z.string().min(1).max(100) })
      .strict()
      .parse(await readJson(request));
    if (
      process.env.PREVIEW_ONLY === "true" ||
      (process.env.LIVE_RUNS_ENABLED ?? process.env.PUBLIC_DEMO_ENABLED) !==
        "true"
    )
      throw new ServiceError(
        "Live AI analysis is paused. You can still use deterministic comparisons.",
        503,
      );
    if (!modelRoutes("analysis").length)
      throw new ServiceError(
        "Configure an AI provider/model route before running live analysis.",
        503,
      );
    if (process.env.VERCEL) {
      const limit = await checkRateLimit("reroute-analysis", {
        request,
        timeout: 3000,
      });
      if (limit.error)
        throw new ServiceError(
          "Public rate protection is unavailable. Live runs are paused.",
          503,
        );
      if (limit.rateLimited)
        throw new ServiceError(
          "Request limit reached. Please try again later.",
          429,
        );
    }
    const session = sessionFor(request),
      runId = randomUUID();
    const record = user
      ? await beginRun(user, scenarioId, runId, "live")
      : null;
    const local = new AbortController();
    const signal = AbortSignal.any([
      request.signal,
      local.signal,
      AbortSignal.timeout(120000),
    ]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const events: AgentEvent[] = [];
        const emit = (event: Omit<AgentEvent, "runId" | "timestamp">) => {
          const full: AgentEvent = {
            ...event,
            runId,
            timestamp: new Date().toISOString(),
          };
          if (event.type !== "result" && events.length < 80) events.push(full);
          if (open && !signal.aborted)
            controller.enqueue(encoder.encode(JSON.stringify(full) + "\n"));
        };
        try {
          const result = await startActiveObservation(
            "reroute-run",
            async (span) => {
              span.update({ metadata: { runId, scenarioId } });
              return runAgent({
                runId,
                scenarioId,
                workspaceId: user?.workspaceId,
                revision: record?.shipmentVersion,
                session,
                origin: new URL(request.url).origin,
                signal,
                emit,
              });
            },
          );
          signal.throwIfAborted();
          if ("kind" in result) {
            signal.throwIfAborted();
            if (user) await pauseRunForInput(user, runId, result.question, events, result.usage, result.durationMs);
            emit({ type: "needs_input", message: result.question });
          } else {
            if (user) await finishRun(user, runId, { proposal: result, events });
            emit({ type: "result", proposal: { ...result, proposalToken: null } });
          }
        } catch (error) {
          const cancelled = request.signal.aborted || local.signal.aborted;
          const status = providerStatus(error);
          const message = signal.aborted
            ? cancelled
              ? "Analysis cancelled. No booking was made."
              : "Analysis timed out safely. No booking was made."
            : status === 429
              ? "The AI provider is busy. Your verified facts are saved. Try the AI review again or compare costs now."
              : status
                ? "The AI provider could not complete the review. Your verified facts are saved. Compare costs or check provider access."
                : error instanceof Error
                  ? error.message
                  : "AI review failed. Your verified facts are saved.";
          if (user)
            try {
              await finishRun(user, runId, {
                events,
                error: cancelled ? undefined : message,
                cancelled,
              });
            } catch {
              /* Do not fabricate saved history after storage failure. */
            }
          if (open && !cancelled)
            controller.enqueue(
              encoder.encode(
                JSON.stringify({
                  type: "error",
                  runId,
                  timestamp: new Date().toISOString(),
                  message,
                }) + "\n",
              ),
            );
        } finally {
          open = false;
          try {
            controller.close();
          } catch {
            /* Reader disconnected. */
          }
        }
      },
      cancel() {
        local.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
