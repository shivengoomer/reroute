"use client";

import * as React from "react";
import type { AgentEvent } from "@/lib/contracts";
import { formatDurationMs } from "@/frontend/format";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Radio,
  Square,
  Wrench,
  XCircle,
} from "lucide-react";

export type RunPhase =
  "initial" | "loading" | "running" | "success" | "cancelled" | "error";

interface ExecutionTimelineProps {
  phase: RunPhase;
  events: AgentEvent[];
  streamedText: string;
  errorMessage: string | null;
}

function estimateProgress(phase: RunPhase, events: AgentEvent[]): number {
  if (phase === "initial") return 0;
  if (phase === "loading") return 12;
  if (phase === "success") return 100;
  if (phase === "cancelled" || phase === "error") {
    const toolCount = events.filter((e) => e.type === "tool_end").length;
    return Math.min(90, 20 + toolCount * 12);
  }
  const toolEnds = events.filter((e) => e.type === "tool_end").length;
  return Math.min(92, 18 + toolEnds * 13);
}

export function ExecutionTimeline({
  phase,
  events,
  streamedText,
  errorMessage,
}: ExecutionTimelineProps) {
  const progressValue = estimateProgress(phase, events);
  const toolEvents = events.filter(
    (e) =>
      e.type === "status" ||
      e.type === "tool_start" ||
      e.type === "tool_end" ||
      e.type === "warning" ||
      e.type === "error",
  );

  return (
    <div className="rounded-[16px] border border-[#efebef] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Radio
            className={`size-4 ${
              phase === "running" || phase === "loading"
                ? "animate-pulse text-[#4a154b]"
                : phase === "success"
                  ? "text-[#4a154b]"
                  : phase === "error"
                    ? "text-[#cc4117]"
                    : "text-[#696969]"
            }`}
            aria-hidden="true"
          />
          <h3 className="font-sora text-[18px] text-[#1d1d1d]">
            Analysis progress
          </h3>
        </div>

        <Badge
          variant="outline"
          className={
            phase === "running" || phase === "loading"
              ? "border-[#4a154b]/40 bg-[#f9f0ff] text-[#4a154b]"
              : phase === "success"
                ? "border-[#4a154b]/40 bg-[#f9f0ff] text-[#4a154b]"
                : phase === "cancelled"
                  ? "border-[#bba7bc]/40 bg-[#f4ede4] text-[#696969]"
                  : phase === "error"
                    ? "border-[#cc4117]/40 bg-[#fff1ec] text-[#a93210]"
                    : "border-[#e6e6e6] bg-[#f7f4f8] text-[#696969]"
          }
        >
          {phase === "initial" && "Ready"}
          {phase === "loading" && "Connecting"}
          {phase === "running" && "Running live analysis"}
          {phase === "success" && "Completed"}
          {phase === "cancelled" && "Stopped by operator"}
          {phase === "error" && "Run failed"}
        </Badge>
      </div>

      <div className="mt-4">
        <Progress
          value={progressValue}
          aria-label="Analysis execution progress"
          className="h-1.5 bg-[#efebef] [&>[data-slot=progress-indicator]]:bg-[#4a154b]"
        />
      </div>

      {/* Initial empty state */}
      {phase === "initial" && toolEvents.length === 0 && (
        <p className="mt-4 text-[14px] leading-[1.6] text-[#696969]">
          Choose a sample shipment and preview its comparison. When live
          analysis is configured, follow the checks here as they run, or stop
          whenever you need to.
        </p>
      )}

      {/* Error / Cancelled alert */}
      {phase === "cancelled" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#bba7bc]/40 bg-[#f4ede4] p-3.5 text-[14px] text-[#696969]"
        >
          <Square className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            Analysis stopped. In-flight updates were aborted and no booking was
            performed. Use Retry analysis to start a fresh run.
          </div>
        </div>
      )}

      {phase === "error" && errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#cc4117]/40 bg-[#fff1ec] p-3.5 text-[14px] text-[#a93210]"
        >
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>{errorMessage}</div>
        </div>
      )}

      {/* Chronological tool/status stream */}
      {toolEvents.length > 0 && (
        <ol
          className="mt-4 space-y-2 max-h-[280px] overflow-y-auto pr-1"
          aria-live="polite"
        >
          {toolEvents.map((ev, index) => {
            const isWarning = ev.type === "warning";
            const isError = ev.type === "error";
            const isStart = ev.type === "tool_start";
            const isEnd = ev.type === "tool_end";

            return (
              <li
                key={`${ev.runId}-${ev.type}-${ev.tool ?? ""}-${index}`}
                className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[13px] ${
                  isWarning
                    ? "border-[#bba7bc]/35 bg-[#f4ede4] text-[#696969]"
                    : isError
                      ? "border-[#cc4117]/35 bg-[#fff1ec] text-[#a93210]"
                      : "border-[#efebef] bg-[#fcfafc] text-[#454245]"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isStart && (
                    <Loader2
                      className="mt-0.5 size-3.5 shrink-0 animate-spin text-[#4a154b]"
                      aria-hidden="true"
                    />
                  )}
                  {isEnd &&
                    (ev.ok === false ? (
                      <XCircle
                        className="mt-0.5 size-3.5 shrink-0 text-[#cc4117]"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="mt-0.5 size-3.5 shrink-0 text-[#4a154b]"
                        aria-hidden="true"
                      />
                    ))}
                  {isWarning && (
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-[#bba7bc]"
                      aria-hidden="true"
                    />
                  )}
                  {isError && (
                    <XCircle
                      className="mt-0.5 size-3.5 shrink-0 text-[#cc4117]"
                      aria-hidden="true"
                    />
                  )}
                  {ev.type === "status" && (
                    <Wrench
                      className="mt-0.5 size-3.5 shrink-0 text-[#696969]"
                      aria-hidden="true"
                    />
                  )}

                  <div className="min-w-0">
                    {ev.tool && (
                      <span className="mr-1.5 font-mono text-[12px] font-semibold text-[#1d1d1d]">
                        {ev.tool}
                      </span>
                    )}
                    <span className="break-words">
                      {ev.message ??
                        (isStart
                          ? "Calling MCP tool…"
                          : isEnd
                            ? ev.ok === false
                              ? "Tool returned error"
                              : "Tool completed"
                            : "")}
                    </span>
                  </div>
                </div>

                {typeof ev.durationMs === "number" && (
                  <span className="shrink-0 font-mono text-[11.5px] text-[#696969] tabular-nums">
                    {formatDurationMs(ev.durationMs)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Public streamed text summary (never hidden reasoning) */}
      {streamedText.trim().length > 0 && (
        <div className="mt-4 rounded-xl border border-[#efebef] bg-[#f7f3f8] p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#696969]">
            Public run summary
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-[1.6] text-[#1d1d1d]">
            {streamedText}
          </p>
        </div>
      )}
    </div>
  );
}
