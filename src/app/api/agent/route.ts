import { startActiveObservation } from "@langfuse/tracing";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { checkRateLimit } from "@vercel/firewall";
import { runAgent } from "@/lib/agent";
import { assertOrigin, sessionFor } from "@/lib/security";
import { errorResponse, readJson } from "@/lib/http";
import { getScenario } from "@/data/scenarios";
import type { AgentEvent } from "@/lib/contracts";
export const runtime = "nodejs";
export const maxDuration = 240;
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    if (process.env.PREVIEW_ONLY === "true")
      return errorResponse(
        new Error(
          "This link is a design preview. Live analysis is not configured yet.",
        ),
        503,
      );
    const { scenarioId } = z
      .object({ scenarioId: z.string() })
      .strict()
      .parse(await readJson(request));
    getScenario(scenarioId);
    const session = sessionFor(request);
    if (!process.env.GROQ_API_KEY)
      return errorResponse(
        new Error(
          "Live analysis needs a Groq API key. Seeded scenario previews are available below.",
        ),
        503,
      );
    if (process.env.VERCEL) {
      if (process.env.PUBLIC_DEMO_ENABLED !== "true")
        return errorResponse(
          new Error(
            "Live analysis is being configured. Scenario previews remain available.",
          ),
          503,
        );
      const limit = await checkRateLimit("reroute-analysis", {
        request,
        timeout: 3000,
      });
      if (limit.error)
        return errorResponse(
          new Error(
            "The demo protection service is unavailable. Please try later.",
          ),
          503,
        );
      if (limit.rateLimited)
        return errorResponse(
          new Error(
            "This demo has reached its request limit. Please try again later.",
          ),
          429,
        );
    }
    const runId = randomUUID();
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
        const emit = (event: Omit<AgentEvent, "runId" | "timestamp">) => {
          if (open && !signal.aborted)
            controller.enqueue(
              encoder.encode(
                JSON.stringify({
                  ...event,
                  runId,
                  timestamp: new Date().toISOString(),
                }) + "\n",
              ),
            );
        };
        try {
          const proposal = await startActiveObservation(
            "reroute-run",
            async (span) => {
              span.update({ metadata: { runId, scenarioId } });
              return runAgent({
                runId,
                scenarioId,
                session,
                origin: new URL(request.url).origin,
                signal,
                emit,
              });
            },
          );
          signal.throwIfAborted();
          emit({ type: "result", proposal });
        } catch (error) {
          if (!request.signal.aborted && !local.signal.aborted) {
            const message = signal.aborted
              ? "The analysis timed out safely. No booking was made."
              : error instanceof Error
                ? error.message
                : "Analysis failed. Please retry.";
            if (open)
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
          }
        } finally {
          if (open) {
            open = false;
            try {
              controller.close();
            } catch {
              /* Reader already disconnected. */
            }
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
