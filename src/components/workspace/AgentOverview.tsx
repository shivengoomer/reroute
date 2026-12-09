"use client";
import {
  Bot,
  Wrench,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Cpu,
  Activity,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
  const inputTokens = preview ? null : proposal?.usage.inputTokens;
  const outputTokens = preview ? null : proposal?.usage.outputTokens;
  return (
    <Card className="gap-0 overflow-hidden">
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl border border-[#00bbcb]/25 bg-[#eeffff]">
              <Bot className="size-6 text-[#006772]" />
            </span>
            <div>
              <p className="font-sora text-[17px]">Shipment recovery agent</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Investigates the delay. Explains the options. Waits for your
                approval.
              </p>
            </div>
          </div>
          <span
            role="status"
            className={`rounded-full border px-3 py-1.5 text-[11px] font-medium ${running ? "border-[#00bbcb]/30 bg-[#eeffff] text-[#006772]" : "bg-[#fbfbfb] text-muted-foreground"}`}
          >
            {running
              ? "Agent running"
              : preview
                ? "Deterministic preview · No model used"
                : health?.configured
                  ? "Live analysis available"
                  : "Preview available · AI setup needed"}
          </span>
        </div>
        <div className="grid gap-4 py-5 md:grid-cols-3">
          {[
            {
              icon: Cpu,
              title: "1. Investigate",
              copy: "The model chooses tools to inspect the shipment, disruption, and SLA.",
              tint: "bg-[#eeffff] text-[#006772]",
            },
            {
              icon: Wrench,
              title: "2. Compare & explain",
              copy: "Validated tools calculate cost and penalties. The agent returns a structured verdict.",
              tint: "bg-[#fff7e0] text-[#7a4200]",
            },
            {
              icon: ShieldCheck,
              title: "3. Review & approve",
              copy: "You confirm the exact route and quote. No autonomous booking.",
              tint: "bg-[#ffeeee] text-[#8e0b29]",
            },
          ].map((s, i) => (
            <div key={s.title} className="relative flex gap-3 md:pr-5">
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${s.tint}`}
              >
                <s.icon className="size-4" />
              </span>
              <div>
                <p className="text-[13px] font-semibold">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {s.copy}
                </p>
              </div>
              {i < 2 && (
                <ArrowRight className="absolute right-0 top-2 hidden size-3 text-muted-foreground/40 md:block" />
              )}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-xl border bg-[#fbfbfb] p-4 text-xs sm:grid-cols-4">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Cpu className="size-3" />
              MODEL
            </p>
            <p className="mt-1.5 break-all font-medium">
              {health?.model ?? "Checking configuration"}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <CheckCircle2 className="size-3" />
              TOOL CALLS
            </p>
            <p className="mt-1.5 font-medium">
              {tools.length
                ? `${successful}/${tools.length} successful`
                : proposal && !preview
                  ? "See saved run details"
                  : "No tools invoked yet"}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Activity className="size-3" />
              TOKENS · IN / OUT
            </p>
            <p className="mt-1.5 font-medium tabular-nums">
              {inputTokens === undefined || inputTokens === null
                ? "—"
                : `${inputTokens.toLocaleString()} / ${outputTokens?.toLocaleString() ?? 0}`}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Clock3 className="size-3" />
              RUN LATENCY
            </p>
            <p className="mt-1.5 font-medium">
              {proposal && !preview
                ? formatDurationMs(proposal.durationMs)
                : "—"}
            </p>
          </div>
        </div>
        <Accordion type="single" collapsible className="mt-1">
          <AccordionItem value="details" className="border-0">
            <AccordionTrigger className="py-3 text-xs text-muted-foreground">
              Agent capabilities & safeguards
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-3 text-xs leading-relaxed text-muted-foreground sm:grid-cols-2">
                <p>
                  <strong className="font-medium text-[#151515]">
                    Tool calling over MCP.
                  </strong>{" "}
                  Seven server-controlled tools inspect quotes, calculate costs,
                  draft a notice, and simulate an approved booking.
                </p>
                <p>
                  <strong className="font-medium text-[#151515]">
                    Validated decisions.
                  </strong>{" "}
                  Zod schemas and deterministic budget checks validate the
                  report; one repair is allowed before a clear failure.
                </p>
                <p>
                  <strong className="font-medium text-[#151515]">
                    Bounded execution.
                  </strong>{" "}
                  Ten steps, token/time limits, Stop, bounded retries, and
                  suspicious carrier-note handling constrain the run.
                </p>
                <p>
                  <strong className="font-medium text-[#151515]">
                    Traceable results.
                  </strong>{" "}
                  Live runs report tokens and latency; Langfuse tracing requires
                  configured credentials. Saved workspace history is available
                  after signing in.
                </p>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                One focused agent. No multi-agent orchestration, agentic
                retrieval, or cross-session model memory is claimed.
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}
