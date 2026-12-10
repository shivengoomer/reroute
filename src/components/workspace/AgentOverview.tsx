"use client";
import {
  Bot,
  CheckCircle2,
  Clock3,
  Cpu,
  Wrench,
  ShieldCheck,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { AgentEvent, Health, Proposal } from "@/lib/contracts";
import type { RunPhase } from "./ExecutionTimeline";
import { formatDurationMs } from "@/frontend/format";

export function AgentOverview({
  health,
  phase,
  events,
  proposal,
}: {
  health: Health | null;
  phase: RunPhase;
  events: AgentEvent[];
  proposal: Proposal | null;
}) {
  const preview = proposal?.runId.startsWith("preview-") ?? false;
  const running = phase === "loading" || phase === "running";
  const tools = events.filter((e) => e.type === "tool_end");
  const successful = tools.filter((e) => e.ok !== false).length;
  const liveResult = proposal && !preview;
  return (
    <section className="rounded-[18px] border border-[#e5e5e5] bg-[#fbfbfb] px-6 py-5 sm:px-7">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#111111]">
          <Bot className="size-6 text-white" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-[-0.3px]">
              Your recovery partner.
            </h2>
            {(running || preview) && (
              <span
                role="status"
                className="rounded-full border border-[#e5e5e5] bg-white px-3 py-1 text-xs font-medium text-[#151515]"
              >
                {running
                  ? "Investigating shipment…"
                  : "Preview · No model used"}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#696969]">
            Investigate the delay, weigh the alternatives, and get a clear
            recommendation. You approve the final route and price.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#696969]">
            <span className="flex items-center gap-1.5">
              <Cpu className="size-3.5" />
              {proposal?.routing?.filter(r=>r.outcome==="succeeded").at(-1)?.provider ?? "Model router"} · {proposal?.routing?.filter(r=>r.outcome==="succeeded").at(-1)?.model ?? health?.model ?? "Checking routes"}
            </span>
            <span className="flex items-center gap-1.5">
              <Wrench className="size-3.5" />8 MCP tools
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" />
              Human approval required
            </span>
          </div>
        </div>
      </div>
      {(running || liveResult) && (
        <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-[#e8dce9] pt-4">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#696969]">
              <CheckCircle2 className="size-3.5" />
              Tool calls
            </dt>
            <dd className="mt-1 text-sm font-semibold">
              {tools.length
                ? `${successful} of ${tools.length} successful`
                : liveResult
                  ? "See saved run"
                  : "Waiting for a tool"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#696969]">Tokens · in / out</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums">
              {liveResult
                ? `${proposal.usage.inputTokens.toLocaleString()} / ${proposal.usage.outputTokens.toLocaleString()}`
                : "Available when complete"}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#696969]">
              <Clock3 className="size-3.5" />
              Latency
            </dt>
            <dd className="mt-1 text-sm font-semibold">
              {liveResult
                ? formatDurationMs(proposal.durationMs)
                : "Run in progress"}
            </dd>
          </div>
        </dl>
      )}
      <Accordion type="single" collapsible className="mt-2">
        <AccordionItem value="safety" className="border-0">
          <AccordionTrigger className="py-2 text-xs font-normal text-[#696969]">
            How the agent works &amp; what keeps you in control
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-4 pt-2 text-[13px] leading-relaxed text-[#696969] sm:grid-cols-2">
              <p>
                <strong className="font-semibold text-[#1d1d1d]">
                  A real tool workflow.
                </strong>{" "}
                The model chooses validated MCP tools to inspect the shipment,
                SLA and quotes. Code calculates money and checks its structured
                report.
              </p>
              <p>
                <strong className="font-semibold text-[#1d1d1d]">
                  A bounded investigation.
                </strong>{" "}
                Ten steps, token/time limits, Stop, bounded retries and
                suspicious-note handling constrain the run. Invalid reports get
                one repair attempt.
              </p>
              <p>
                <strong className="font-semibold text-[#1d1d1d]">
                  You decide what gets booked.
                </strong>{" "}
                A signed approval binds the exact route, quote and shipment
                revision. Carrier booking is simulated.
              </p>
              <p>
                <strong className="font-semibold text-[#1d1d1d]">
                  Visible execution.
                </strong>{" "}
                Live tool summaries, tokens and latency describe actual
                activity. Langfuse delivery needs configured keys. Preview uses
                deterministic policy without an LLM.
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
