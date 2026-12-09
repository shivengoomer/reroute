"use client";

import * as React from "react";
import { proposalSchema } from "@/lib/contracts";
import type {
  AgentEvent,
  Booking,
  Health,
  Proposal,
  PublicScenario,
} from "@/lib/contracts";
import {
  ApiError,
  approveReroute,
  bookReroute,
  fetchHealth,
  fetchScenarios,
  streamAgentRun,
} from "@/frontend/api";
import {
  formatCentsExact,
  formatDay,
  formatDecisionLabel,
  formatDurationMs,
} from "@/frontend/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
} from "lucide-react";
import { ScenarioSelector } from "./ScenarioSelector";
import { ExecutionTimeline, type RunPhase } from "./ExecutionTimeline";
import { ProposalCharts } from "./ProposalCharts";
import { OptionsComparisonTable } from "./OptionsComparisonTable";
import {
  ApprovalBookingDialog,
  type InMemoryApproval,
} from "./ApprovalBookingDialog";

export function Workspace() {
  const [scenarios, setScenarios] = React.useState<PublicScenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = React.useState(true);
  const [scenariosError, setScenariosError] = React.useState<string | null>(
    null,
  );
  const [selectedScenarioId, setSelectedScenarioId] =
    React.useState<string>("");

  const [health, setHealth] = React.useState<Health | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);

  const [phase, setPhase] = React.useState<RunPhase>("initial");
  const [events, setEvents] = React.useState<AgentEvent[]>([]);
  const [streamedText, setStreamedText] = React.useState("");
  const [proposal, setProposal] = React.useState<Proposal | null>(null);
  const [runError, setRunError] = React.useState<string | null>(null);

  // Approval and booking live strictly in memory (never localStorage/sessionStorage).
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [approval, setApproval] = React.useState<InMemoryApproval | null>(null);
  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [isApproving, setIsApproving] = React.useState(false);
  const [isBooking, setIsBooking] = React.useState(false);
  const [bookingError, setBookingError] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const runSequenceRef = React.useRef(0);
  const activeRunIdRef = React.useRef<string | null>(null);

  const applyMetadata = React.useCallback(async (signal?: AbortSignal) => {
    const [scenariosResult, healthResult] = await Promise.allSettled([
      fetchScenarios(signal),
      fetchHealth(signal),
    ]);
    return { scenariosResult, healthResult };
  }, []);

  const commitMetadata = React.useCallback(
    (
      scenariosResult: PromiseSettledResult<PublicScenario[]>,
      healthResult: PromiseSettledResult<Health>,
    ) => {
      if (scenariosResult.status === "fulfilled") {
        setScenarios(scenariosResult.value);
        setSelectedScenarioId((prev) =>
          prev && scenariosResult.value.some((s) => s.id === prev)
            ? prev
            : (scenariosResult.value[0]?.id ?? ""),
        );
      } else {
        const reason = scenariosResult.reason;
        setScenariosError(
          reason instanceof Error
            ? reason.message
            : "Unable to load seeded scenarios.",
        );
      }

      if (healthResult.status === "fulfilled") {
        setHealth(healthResult.value);
      } else {
        const reason = healthResult.reason;
        setHealthError(
          reason instanceof Error
            ? reason.message
            : "Unable to reach /api/health.",
        );
      }

      setScenariosLoading(false);
    },
    [],
  );

  const loadWorkspaceMetadata = React.useCallback(
    async (signal?: AbortSignal) => {
      setScenariosLoading(true);
      setScenariosError(null);
      setHealthError(null);
      const { scenariosResult, healthResult } = await applyMetadata(signal);
      if (signal?.aborted) return;
      commitMetadata(scenariosResult, healthResult);
    },
    [applyMetadata, commitMetadata],
  );

  React.useEffect(() => {
    const controller = new AbortController();
    void applyMetadata(controller.signal).then(
      ({ scenariosResult, healthResult }) => {
        if (controller.signal.aborted) return;
        commitMetadata(scenariosResult, healthResult);
      },
    );
    return () => {
      controller.abort();
      abortRef.current?.abort();
    };
  }, [applyMetadata, commitMetadata]);

  const resetRunState = React.useCallback(() => {
    setEvents([]);
    setStreamedText("");
    setProposal(null);
    setRunError(null);
    setApproval(null);
    setBooking(null);
    setBookingError(null);
    setDialogOpen(false);
  }, []);

  const handleSelectScenario = React.useCallback(
    (scenarioId: string) => {
      if (phase === "loading" || phase === "running") return;
      setSelectedScenarioId(scenarioId);
      setPhase("initial");
      resetRunState();
    },
    [phase, resetRunState],
  );

  const handlePreview = React.useCallback(async () => {
    if (!selectedScenarioId) return;
    abortRef.current?.abort();
    const seq = ++runSequenceRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    resetRunState();
    setPhase("loading");
    try {
      const response = await fetch(
        `/api/preview?scenarioId=${encodeURIComponent(selectedScenarioId)}`,
        { signal: controller.signal },
      );
      if (!response.ok)
        throw new Error("Unable to load the sample comparison.");
      const sample = proposalSchema.parse(await response.json());
      if (seq !== runSequenceRef.current || controller.signal.aborted) return;
      setProposal(sample);
      setPhase("success");
    } catch (error) {
      if (seq !== runSequenceRef.current || controller.signal.aborted) return;
      setRunError(
        error instanceof Error ? error.message : "Preview unavailable.",
      );
      setPhase("error");
    }
  }, [selectedScenarioId, resetRunState]);

  const handleStop = React.useCallback(() => {
    runSequenceRef.current += 1;
    activeRunIdRef.current = null;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setPhase("cancelled");
  }, []);

  const handleRunAnalysis = React.useCallback(async () => {
    if (!selectedScenarioId) return;

    // Abort any prior in-flight run and increment sequence guard.
    abortRef.current?.abort();
    const seq = runSequenceRef.current + 1;
    runSequenceRef.current = seq;
    activeRunIdRef.current = null;

    const controller = new AbortController();
    abortRef.current = controller;

    resetRunState();
    setPhase("loading");

    let finalProposal: Proposal | null = null;
    let streamErrored = false;

    try {
      await streamAgentRun(
        selectedScenarioId,
        (event) => {
          // Stale-response & abort guard
          if (runSequenceRef.current !== seq || controller.signal.aborted) {
            return;
          }

          if (!activeRunIdRef.current && event.runId) {
            activeRunIdRef.current = event.runId;
          } else if (
            activeRunIdRef.current &&
            event.runId &&
            event.runId !== activeRunIdRef.current
          ) {
            return;
          }

          setPhase((prev) => (prev === "loading" ? "running" : prev));
          setEvents((prev) => [...prev, event]);

          if (event.type === "text" && typeof event.text === "string") {
            setStreamedText((prev) => prev + event.text);
          } else if (event.type === "result" && event.proposal) {
            finalProposal = event.proposal;
            setProposal(event.proposal);
          } else if (event.type === "error") {
            streamErrored = true;
            setRunError(event.message ?? "Analysis terminated with an error.");
          }
        },
        controller.signal,
      );

      if (runSequenceRef.current !== seq || controller.signal.aborted) {
        return;
      }

      if (streamErrored) {
        setPhase("error");
      } else if (finalProposal) {
        setPhase("success");
      } else {
        setRunError(
          "The agent stream ended without returning a structured decision proposal.",
        );
        setPhase("error");
      }
    } catch (err) {
      if (runSequenceRef.current !== seq || controller.signal.aborted) {
        return;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        setPhase("cancelled");
        return;
      }
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Unexpected error while running shipment analysis.";
      setRunError(message);
      setPhase("error");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, [resetRunState, selectedScenarioId]);

  const selectedScenario =
    scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0] ?? null;

  const chosenOption = React.useMemo(() => {
    if (!proposal || !proposal.report.chosenRouteId) return null;
    return (
      proposal.options.find(
        (opt) => opt.routeId === proposal.report.chosenRouteId,
      ) ?? null
    );
  }, [proposal]);

  const canOfferBooking =
    proposal !== null &&
    proposal.report.decision === "recommend_reroute" &&
    typeof proposal.proposalToken === "string" &&
    proposal.proposalToken.length > 0 &&
    chosenOption !== null;

  const handleApproveQuote = React.useCallback(async () => {
    if (!proposal || !proposal.proposalToken || !chosenOption) return;
    if (isApproving || isBooking) return;

    setIsApproving(true);
    setBookingError(null);
    const targetRunId = proposal.runId;

    try {
      const res = await approveReroute({
        proposalToken: proposal.proposalToken,
        routeId: chosenOption.routeId,
        costCents: chosenOption.bookingCostCents,
      });

      // Guard against stale response if user ran a new analysis meanwhile
      setApproval({
        approvalToken: res.approvalToken,
        expiresAt: res.expiresAt,
        runId: targetRunId,
        routeId: chosenOption.routeId,
        costCents: chosenOption.bookingCostCents,
      });
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Approval request failed.",
      );
    } finally {
      setIsApproving(false);
    }
  }, [chosenOption, isApproving, isBooking, proposal]);

  const handleConfirmBooking = React.useCallback(async () => {
    if (!proposal || !chosenOption || !approval) return;
    if (isBooking || isApproving) return;

    const expMs = Date.parse(approval.expiresAt);
    if (
      approval.runId !== proposal.runId ||
      approval.routeId !== chosenOption.routeId ||
      approval.costCents !== chosenOption.bookingCostCents ||
      !Number.isFinite(expMs) ||
      Date.now() >= expMs
    ) {
      setApproval(null);
      setBookingError(
        "Approval expired or quote changed. Please review and approve again.",
      );
      return;
    }

    setIsBooking(true);
    setBookingError(null);

    try {
      const confirmed = await bookReroute({
        approvalToken: approval.approvalToken,
        routeId: chosenOption.routeId,
        costCents: chosenOption.bookingCostCents,
      });
      setBooking(confirmed);
    } catch (err) {
      // Keep non-expired approval in memory so retry uses the same idempotent token.
      setBookingError(
        err instanceof Error
          ? err.message
          : "Simulated booking failed. You can retry with your existing approval.",
      );
    } finally {
      setIsBooking(false);
    }
  }, [approval, chosenOption, isApproving, isBooking, proposal]);

  const handleClearExpiredApproval = React.useCallback(() => {
    setApproval(null);
    setBookingError(
      "Approval expired or quote changed. Please review and approve again.",
    );
  }, []);

  const isRunning = phase === "loading" || phase === "running";
  const liveReady = health ? health.configured : true;

  return (
    <section
      id="workspace"
      className="relative z-20 mx-auto max-w-[1376px] bg-white px-4 py-14 sm:py-20"
    >
      {/* Left-aligned workspace header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#f0f0f0] pb-6">
        <div>
          <div className="mb-3 inline-flex items-center gap-2">
            <span
              className="size-2 rounded-full bg-[#f34a60]"
              aria-hidden="true"
            />
            <span className="font-inter-label text-[14px] text-[#151515]">
              The recovery desk
            </span>
          </div>
          <h2 className="font-sora text-[30px] sm:text-[38px] leading-[1.1] tracking-[-0.02em] text-[#151515]">
            Try a shipment.
          </h2>
          <p className="mt-2 max-w-[680px] text-[15px] sm:text-[16px] leading-[1.6] text-[#646567]">
            Explore six sample shipments. Compare the routes, review the costs,
            and see which decision fits. All carrier data and bookings are
            simulated.
          </p>
        </div>

        {/* Live Health Pill */}
        <div className="flex flex-wrap items-center gap-2">
          {health ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium ${
                    liveReady
                      ? "border-[#00bbcb]/35 bg-[#eeffff] text-[#006772]"
                      : "border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]"
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      liveReady ? "bg-[#00bbcb]" : "bg-[#eaa700]"
                    }`}
                    aria-hidden="true"
                  />
                  {liveReady
                    ? `Model configured · ${health.model}`
                    : health.modelConfigured
                      ? "Preview mode"
                      : "Model not configured"}
                  <Info className="size-3.5 opacity-75" aria-hidden="true" />
                </div>
              </TooltipTrigger>
              <TooltipContent className="max-w-[260px] bg-[#151515] text-white">
                <p>
                  Model configured: {String(health.modelConfigured)} · Tracing:{" "}
                  {String(health.tracingConfigured)} · Public demo:{" "}
                  {String(health.publicDemoEnabled)}
                </p>
                {health.missing.length > 0 && (
                  <p className="mt-1 text-white/80">
                    Missing: {health.missing.join(", ")}
                  </p>
                )}
              </TooltipContent>
            </Tooltip>
          ) : healthError ? (
            <Badge
              variant="outline"
              className="rounded-full border-[#f34a60]/40 bg-[#ffeeee] px-3 py-1 text-[12px] text-[#8e0b29]"
            >
              Health check unavailable
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="rounded-full border-[#e5e5e5] bg-[#f5f5f5] px-3 py-1 text-[12px] text-[#646567]"
            >
              Checking runtime…
            </Badge>
          )}
        </div>
      </div>

      {/* Friendly config warning when model or public demo is disabled */}
      {health && !liveReady && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 rounded-[18px] border border-[#eaa700]/40 bg-[#fff7e0] p-4 text-[14px] text-[#7a4200]"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <strong className="font-semibold">
              {!health.modelConfigured
                ? "Live model execution is not configured:"
                : "Public live demo runs are currently paused:"}
            </strong>{" "}
            {!health.modelConfigured
              ? "Server-side model credentials are not active in this environment."
              : "Live analysis is paused for this preview. Choose Preview comparison to explore the sample results."}{" "}
            You can inspect all six sample scenarios below.
          </div>
        </div>
      )}

      {/* Scenario loading / error / selector */}
      <div className="mt-6">
        {scenariosLoading ? (
          <div className="flex items-center gap-3 rounded-[18px] border border-[#f0f0f0] bg-white p-6 text-[14px] text-[#646567]">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading seeded operational scenarios…
          </div>
        ) : scenariosError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#f34a60]/40 bg-[#ffeeee] p-5 text-[14px] text-[#8e0b29]"
          >
            <div>{scenariosError}</div>
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadWorkspaceMetadata()}
              className="h-10 rounded-full border-[#8e0b29]/30 bg-white px-4 text-[#8e0b29] hover:bg-white/90"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Reload scenarios
            </Button>
          </div>
        ) : scenarios.length === 0 ? (
          <div className="rounded-[18px] border border-[#f0f0f0] bg-[#fbfbfb] p-6 text-[14px] text-[#646567]">
            No seeded scenarios were returned by{" "}
            <code className="font-mono">/api/scenarios</code>.
          </div>
        ) : (
          <ScenarioSelector
            scenarios={scenarios}
            selectedId={selectedScenarioId}
            onSelect={handleSelectScenario}
            disabled={isRunning}
          />
        )}
      </div>

      {/* Action Bar: Run / Stop / Retry */}
      {selectedScenario && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#f0f0f0] bg-[#fbfbfb] p-4 sm:px-6">
          <div className="text-[13.5px] text-[#3a3b3c]">
            <span className="font-semibold text-[#151515]">
              Active scenario:
            </span>{" "}
            {selectedScenario.title}{" "}
            <span className="text-[#646567]">
              ({selectedScenario.shipment.origin} →{" "}
              {selectedScenario.shipment.destination})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isRunning}
              onClick={() => void handlePreview()}
              className="h-12 rounded-full border-[#dbdbdb] bg-white px-5 text-[15px] font-semibold"
            >
              Preview comparison
            </Button>
            <Button
              type="button"
              disabled={isRunning || !liveReady}
              onClick={() => void handleRunAnalysis()}
              className="cta-primary-pill h-12 px-6 text-[15px] font-semibold"
            >
              {isRunning ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Analyzing…
                </>
              ) : phase === "success" ||
                phase === "cancelled" ||
                phase === "error" ? (
                <>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry analysis
                </>
              ) : (
                <>
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Run analysis
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={!isRunning}
              onClick={handleStop}
              className="h-12 rounded-full border-[#dbdbdb] bg-white px-5 text-[15px] font-semibold text-[#151515] hover:bg-[#f5f5f5] disabled:opacity-45"
            >
              <Square className="size-3.5 fill-current" aria-hidden="true" />
              Stop
            </Button>
          </div>
        </div>
      )}

      {/* Live Timeline */}
      <div className="mt-6">
        {proposal?.runId.startsWith("preview-") ? (
          <p
            role="status"
            className="rounded-[18px] border border-[#e5e5e5] bg-[#f4f7f7] p-5 text-sm"
          >
            Sample comparison · calculated from seeded data. No AI or MCP run
            occurred. Booking is disabled in this preview.
          </p>
        ) : (
          <ExecutionTimeline
            phase={phase}
            events={events}
            streamedText={streamedText}
            errorMessage={runError}
          />
        )}
      </div>

      {/* Proposal Results (Verdict + Warnings + Table + Charts + Approval/Booking) */}
      {proposal && (
        <div className="mt-8 space-y-6">
          {/* Injection / Risk Banner */}
          {(proposal.report.injectionFlagged ||
            proposal.report.risks.length > 0) && (
            <div
              role="alert"
              className={`rounded-[18px] border p-5 ${
                proposal.report.injectionFlagged
                  ? "border-[#f34a60]/45 bg-[#ffeeee] text-[#8e0b29]"
                  : "border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]"
              }`}
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 size-5 shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <div className="font-sora text-[16px]">
                    {proposal.report.injectionFlagged
                      ? "Prompt-injection attempt flagged in carrier note — ignored by policy"
                      : "Operational risk considerations"}
                  </div>
                  {proposal.report.risks.length > 0 && (
                    <ul className="list-disc pl-5 text-[14px] leading-[1.55]">
                      {proposal.report.risks.map((risk, idx) => (
                        <li key={idx}>{risk}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Decision Verdict Card */}
          <div className="rounded-[18px] border border-[#e5e5e5] bg-white p-6 sm:p-8">
            <div className="prism-rim-bar -mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 h-1 rounded-t-[18px]" />

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f0f0f0] pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className={
                      proposal.report.decision === "recommend_reroute"
                        ? "rounded-md bg-[#eeffff] text-[#006772] border border-[#00bbcb]/40 text-[12px] font-semibold"
                        : proposal.report.decision === "hold"
                          ? "rounded-md bg-[#f5f5f5] text-[#151515] border border-[#dbdbdb] text-[12px] font-semibold"
                          : "rounded-md bg-[#fff7e0] text-[#7a4200] border border-[#eaa700]/40 text-[12px] font-semibold"
                    }
                  >
                    {formatDecisionLabel(proposal.report.decision)}
                  </Badge>

                  {proposal.report.chosenRouteId && (
                    <span className="font-mono text-[12.5px] font-semibold text-[#151515]">
                      Selected lane: {proposal.report.chosenRouteId}
                    </span>
                  )}

                  {booking ? (
                    <Badge className="rounded-md bg-[#151515] text-white text-[12px]">
                      Simulated booking confirmed
                    </Badge>
                  ) : proposal.report.decision === "recommend_reroute" ? (
                    <Badge
                      variant="outline"
                      className="rounded-md border-[#eaa700]/50 bg-[#fff7e0] text-[#7a4200] text-[12px]"
                    >
                      {proposal.runId.startsWith("preview-")
                        ? "Sample only · booking disabled"
                        : "Awaiting your approval"}
                    </Badge>
                  ) : null}
                </div>

                <h3 className="mt-3 font-sora text-[24px] sm:text-[28px] leading-[1.25] text-[#151515]">
                  {proposal.report.decision === "recommend_reroute" &&
                  chosenOption
                    ? `Reroute via ${chosenOption.carrier} (${chosenOption.routeId})`
                    : proposal.report.decision === "hold"
                      ? "Hold existing shipment route"
                      : "Escalate shipment to operations lead"}
                </h3>
              </div>

              {/* Savings & Run Telemetry */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="rounded-xl border border-[#f0f0f0] bg-[#fbfbfb] px-4 py-2.5 text-right">
                  <div className="text-[11.5px] font-medium text-[#646567]">
                    Net savings vs. baseline
                  </div>
                  <div className="font-sora text-[20px] text-[#151515]">
                    {formatCentsExact(proposal.savingsCents)}
                  </div>
                </div>

                {canOfferBooking && !booking && (
                  <Button
                    type="button"
                    onClick={() => setDialogOpen(true)}
                    className="cta-primary-pill h-12 px-6 text-[15px] font-semibold"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Approve & simulate booking
                  </Button>
                )}
              </div>
            </div>

            {/* Simulated Booking Confirmation Banner (only after actual POST /api/book confirmation) */}
            {booking && (
              <div
                role="status"
                className="mt-5 rounded-[16px] border border-[#00bbcb]/45 bg-[#eeffff] p-5 text-[#006772]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 size-5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-sora text-[17px] text-[#151515]">
                          Simulated booking confirmed
                        </span>
                        <Badge className="rounded-md bg-[#151515] text-white text-[11.5px]">
                          Simulated booking
                        </Badge>
                      </div>
                      <p className="mt-1 text-[14px] text-[#006772]">
                        Confirmation ID{" "}
                        <code className="font-mono font-semibold">
                          {booking.bookingId}
                        </code>{" "}
                        · {booking.carrier} ({booking.routeId}) · Exact charge{" "}
                        <span className="font-mono font-semibold">
                          {formatCentsExact(booking.costCents)}
                        </span>{" "}
                        · ETA {formatDay(booking.etaDays)}. Mock carrier
                        confirmation only; no real freight transaction occurred.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Rationale + Evidence + Notice Draft */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <h4 className="font-sora text-[16px] text-[#151515]">
                    Decision rationale
                  </h4>
                  <p className="mt-2 text-[15px] leading-[1.65] text-[#3a3b3c]">
                    {proposal.report.rationale}
                  </p>
                </div>

                <div>
                  <h4 className="font-sora text-[16px] text-[#151515]">
                    {proposal.runId.startsWith("preview-")
                      ? "Sample evidence"
                      : "Verified tool evidence"}
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {proposal.report.evidence.map((ev, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-[#f0f0f0] bg-[#fbfbfb] px-3.5 py-2.5 text-[13.5px]"
                      >
                        <code className="mt-0.5 shrink-0 rounded-md bg-white border border-[#e5e5e5] px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#151515]">
                          {ev.tool}
                        </code>
                        <span className="text-[#3a3b3c] leading-[1.5]">
                          {ev.fact}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {proposal.report.customerNoticeDraft && (
                  <div className="rounded-[16px] border border-[#f0f0f0] bg-[#f4f7f7] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#151515]">
                      <FileText
                        className="size-4 text-[#006772]"
                        aria-hidden="true"
                      />
                      Customer notice draft
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-[1.6] text-[#3a3b3c]">
                      {proposal.report.customerNoticeDraft}
                    </p>
                  </div>
                )}

                {!proposal.runId.startsWith("preview-") && (
                  <div className="rounded-[16px] border border-[#f0f0f0] bg-[#fbfbfb] p-4 text-[12.5px] text-[#646567]">
                    <div className="font-semibold text-[#151515] mb-2">
                      Run telemetry
                    </div>
                    <dl className="grid grid-cols-2 gap-y-1.5">
                      <dt>Run ID</dt>
                      <dd className="font-mono text-right text-[#151515] truncate">
                        {proposal.runId}
                      </dd>
                      <dt>Latency</dt>
                      <dd className="font-mono text-right text-[#151515]">
                        {formatDurationMs(proposal.durationMs)}
                      </dd>
                      <dt>Token usage</dt>
                      <dd className="font-mono text-right text-[#151515]">
                        {proposal.usage.inputTokens.toLocaleString()} in /{" "}
                        {proposal.usage.outputTokens.toLocaleString()} out
                      </dd>
                      <dt>Langfuse trace</dt>
                      <dd className="font-mono text-right text-[#151515] truncate">
                        {proposal.traceId ?? "Disabled / none"}
                      </dd>
                    </dl>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Options Comparison Table */}
          <OptionsComparisonTable
            baseline={proposal.baseline}
            options={proposal.options}
            report={proposal.report}
            budgetCapCents={proposal.budgetCapCents}
            booking={booking}
          />

          {/* Cost Breakdown & ETA Charts */}
          <ProposalCharts
            baseline={proposal.baseline}
            options={proposal.options}
            chosenRouteId={proposal.report.chosenRouteId}
            deadlineDay={
              selectedScenario?.shipment.deadlineDay ??
              proposal.baseline.etaDays
            }
            budgetCapCents={proposal.budgetCapCents}
          />

          {/* Explicit Approval & Booking Modal */}
          {canOfferBooking && chosenOption && (
            <ApprovalBookingDialog
              open={dialogOpen}
              onOpenChange={setDialogOpen}
              proposal={proposal}
              chosenOption={chosenOption}
              approval={approval}
              booking={booking}
              isApproving={isApproving}
              isBooking={isBooking}
              actionError={bookingError}
              onApprove={() => void handleApproveQuote()}
              onConfirmBook={() => void handleConfirmBooking()}
              onClearExpiredApproval={handleClearExpiredApproval}
            />
          )}
        </div>
      )}
    </section>
  );
}
