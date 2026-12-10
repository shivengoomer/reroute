"use client";

import * as React from "react";
import Link from "next/link";
import { proposalSchema } from "@/lib/contracts";
import type {
  AgentEvent,
  Booking,
  Health,
  Proposal,
  PublicScenario,
} from "@/lib/contracts";
import type { RunDetail } from "@/lib/saas-contracts";
import {
  ApiError,
  approveReroute,
  bookReroute,
  fetchHealth,
  fetchScenarios,
  streamAgentRun,
} from "@/frontend/api";
import { fetchRunDetail } from "@/frontend/saas-api";
import {
  formatCentsExact,
  formatDateTime,
  formatDay,
  formatDecisionLabel,
  formatDurationMs,
} from "@/frontend/format";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { RunStatusBadge } from "@/components/workspace/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  History,
  Info,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
} from "lucide-react";
import { AgentOverview } from "./AgentOverview";
import { ScenarioSelector } from "./ScenarioSelector";
import { ExecutionTimeline, type RunPhase } from "./ExecutionTimeline";
import { ProposalCharts } from "./ProposalCharts";
import { OptionsComparisonTable } from "./OptionsComparisonTable";
import {
  ApprovalBookingDialog,
  type InMemoryApproval,
} from "./ApprovalBookingDialog";

export function Workspace({
  initialScenarioId,
  initialRunId,
  autoStart,
  embedded = false,
}: {
  initialScenarioId?: string;
  initialRunId?: string;
  autoStart?: "preview" | "live";
  embedded?: boolean;
}) {
  const {
    data: workspaceData,
    loading: workspaceLoading,
    isDemo,
    isViewer,
    reload,
  } = useWorkspace();

  const [scenarios, setScenarios] = React.useState<PublicScenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = React.useState(true);
  const [scenariosError, setScenariosError] = React.useState<string | null>(
    null,
  );
  const [selectedScenarioId, setSelectedScenarioId] = React.useState<string>(
    initialScenarioId ?? "",
  );

  const [health, setHealth] = React.useState<Health | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);

  const [phase, setPhase] = React.useState<RunPhase>("initial");
  const [events, setEvents] = React.useState<AgentEvent[]>([]);
  const [streamedText, setStreamedText] = React.useState("");
  const [proposal, setProposal] = React.useState<Proposal | null>(null);
  const [runError, setRunError] = React.useState<string | null>(null);

  const [restoredRun, setRestoredRun] = React.useState<RunDetail | null>(null);
  const [restoringRun, setRestoringRun] = React.useState(Boolean(initialRunId));
  const [restoreError, setRestoreError] = React.useState<string | null>(null);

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
            : initialScenarioId &&
                scenariosResult.value.some((s) => s.id === initialScenarioId)
              ? initialScenarioId
              : (scenariosResult.value[0]?.id ?? ""),
        );
      } else {
        const reason = scenariosResult.reason;
        setScenariosError(
          reason instanceof Error
            ? reason.message
            : "Unable to load scenarios.",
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
    [initialScenarioId],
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

  // Restore saved run when initialRunId is supplied
  const loadSavedRun = React.useCallback(
    async (runId: string, signal?: AbortSignal) => {
      setRestoringRun(true);
      setRestoreError(null);
      try {
        const detail = await fetchRunDetail(runId, signal);
        if (signal?.aborted) return;
        if (embedded && initialScenarioId && detail.shipmentId !== initialScenarioId) throw new Error("This investigation belongs to a different case.");
        setRestoredRun(detail);
        setSelectedScenarioId(detail.scenarioId || detail.shipmentId);
        setProposal(detail.proposal);
        setBooking(detail.booking);
        setApproval(null);
        setBookingError(null);
        setEvents(detail.events);
        setStreamedText("");
        if (detail.status === "error") {
          setRunError(detail.error ?? "Saved run terminated with an error.");
          setPhase("error");
        } else if (detail.status === "needs_input") {
          setRunError(null);
          setPhase("success");
        } else if (detail.status === "cancelled") {
          setRunError(null);
          setPhase("cancelled");
        } else if (detail.proposal) {
          setRunError(null);
          setPhase("success");
        } else {
          setRunError(null);
          setPhase("initial");
        }
      } catch (err) {
        if (signal?.aborted) return;
        setRestoreError(
          err instanceof Error
            ? err.message
            : "Unable to restore the requested run.",
        );
      } finally {
        if (!signal?.aborted) {
          setRestoringRun(false);
        }
      }
    },
    [embedded, initialScenarioId],
  );

  React.useEffect(() => {
    if (!initialRunId) return;
    const controller = new AbortController();
    void fetchRunDetail(initialRunId, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        if (embedded && initialScenarioId && detail.shipmentId !== initialScenarioId) throw new Error("This investigation belongs to a different case.");
        setRestoredRun(detail);
        setSelectedScenarioId(detail.scenarioId || detail.shipmentId);
        setProposal(detail.proposal);
        setBooking(detail.booking);
        setApproval(null);
        setBookingError(null);
        setEvents(detail.events);
        setStreamedText("");
        setRestoreError(null);
        if (detail.status === "error") {
          setRunError(detail.error ?? "Saved run terminated with an error.");
          setPhase("error");
        } else if (detail.status === "needs_input") {
          setRunError(null);
          setPhase("success");
        } else if (detail.status === "cancelled") {
          setRunError(null);
          setPhase("cancelled");
        } else if (detail.proposal) {
          setRunError(null);
          setPhase("success");
        } else {
          setRunError(null);
          setPhase("initial");
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setRestoreError(
          err instanceof Error
            ? err.message
            : "Unable to restore the requested run.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRestoringRun(false);
        }
      });
    return () => controller.abort();
  }, [initialRunId, embedded, initialScenarioId]);

  const resetRunState = React.useCallback(() => {
    setEvents([]);
    setStreamedText("");
    setProposal(null);
    setRestoredRun(null);
    setRestoreError(null);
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
      window.history.replaceState(
        null,
        "",
        `/console?scenario=${encodeURIComponent(scenarioId)}`,
      );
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
      const response = await fetch("/api/runs/preview", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: selectedScenarioId }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const detail =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Unable to load the sample comparison.";
        throw new Error(detail);
      }
      const sample = proposalSchema.parse(await response.json());
      if (seq !== runSequenceRef.current || controller.signal.aborted) return;
      setProposal(sample);
      setPhase("success");
      void reload();
    } catch (error) {
      if (seq !== runSequenceRef.current || controller.signal.aborted) return;
      setRunError(
        error instanceof Error ? error.message : "Preview unavailable.",
      );
      setPhase("error");
    }
  }, [selectedScenarioId, resetRunState, reload]);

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
    if (!selectedScenarioId || isViewer) return;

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
    let needsInput = false;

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
          } else if (event.type === "needs_input") {
            needsInput = true;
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

      if (needsInput) {
        setPhase("success");
        await reload();
      } else if (streamErrored) {
        setPhase("error");
        void reload();
      } else if (finalProposal) {
        setPhase("success");
        void reload();
      } else {
        setRunError(
          "The agent stream ended without returning a structured decision proposal.",
        );
        setPhase("error");
        void reload();
      }
    } catch (err) {
      if (runSequenceRef.current !== seq || controller.signal.aborted) {
        return;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        setPhase("cancelled");
        void reload();
        return;
      }
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Unexpected error while running shipment analysis.";
      setRunError(message);
      setPhase("error");
      void reload();
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, [isViewer, reload, resetRunState, selectedScenarioId]);

  const workspaceShipmentIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const s of workspaceData?.shipments ?? []) {
      if (s.source === "workspace") {
        ids.add(s.id);
      }
    }
    return ids;
  }, [workspaceData?.shipments]);

  const selectedShipmentMeta = React.useMemo(() => {
    return (
      workspaceData?.shipments.find((s) => s.id === selectedScenarioId) ?? null
    );
  }, [selectedScenarioId, workspaceData?.shipments]);

  const isSelectedArchived = selectedShipmentMeta?.status === "archived";
  const factGate = Boolean(
    !isDemo &&
    selectedShipmentMeta &&
    (selectedShipmentMeta.workflow.verifiedVersion !==
      selectedShipmentMeta.version ||
      (selectedShipmentMeta.workflow.question &&
        !selectedShipmentMeta.workflow.answer) ||
      selectedShipmentMeta.workflow.closure),
  );

  const selectedScenario =
    scenarios.find((s) => s.id === selectedScenarioId) ?? (embedded ? null : scenarios[0]) ?? null;

  const chosenOption = React.useMemo(() => {
    if (!proposal || !proposal.report.chosenRouteId) return null;
    return (
      proposal.options.find(
        (opt) => opt.routeId === proposal.report.chosenRouteId,
      ) ?? null
    );
  }, [proposal]);

  const canOfferBooking =
    !isViewer &&
    !factGate &&
    proposal !== null &&
    proposal.report.decision === "recommend_reroute" &&
    typeof proposal.proposalToken === "string" &&
    proposal.proposalToken.length > 0 &&
    chosenOption !== null &&
    !(restoredRun && restoredRun.mode === "preview");

  const handleApproveQuote = React.useCallback(async () => {
    if (!proposal || !proposal.proposalToken || !chosenOption || isViewer)
      return;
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
  }, [chosenOption, isApproving, isBooking, isViewer, proposal]);

  const handleConfirmBooking = React.useCallback(async () => {
    if (!proposal || !chosenOption || !approval || isViewer) return;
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
      void reload();
    } catch (err) {
      setBookingError(
        err instanceof Error
          ? err.message
          : "Simulated booking failed. You can retry with your existing approval.",
      );
    } finally {
      setIsBooking(false);
    }
  }, [
    approval,
    chosenOption,
    isApproving,
    isBooking,
    isViewer,
    proposal,
    reload,
  ]);

  const handleClearExpiredApproval = React.useCallback(() => {
    setApproval(null);
    setBookingError(
      "Approval expired or quote changed. Please review and approve again.",
    );
  }, []);

  const isRunning = phase === "loading" || phase === "running";
  const liveReady = health ? health.configured : false;
  const autoStarted = React.useRef(false);
  React.useEffect(() => {
    if (
      autoStarted.current ||
      !autoStart ||
      initialRunId ||
      scenariosLoading ||
      workspaceLoading ||
      !health ||
      !selectedScenario ||
      selectedScenario.id !== initialScenarioId ||
      factGate ||
      isViewer
    )
      return;
    const scheduled = window.setTimeout(() => {
      if (autoStarted.current) return;
      autoStarted.current = true;
      // The explicit navigation intent is consumed once; refreshing must not charge for another run.
      const location = new URL(window.location.href);
      location.searchParams.delete("auto");
      window.history.replaceState(null, "", location.pathname + location.search);
      if (autoStart === "live") {
        if (health.configured) void handleRunAnalysis();
      } else void handlePreview();
    }, 0);
    return () => window.clearTimeout(scheduled);
  }, [
    autoStart,
    initialRunId,
    scenariosLoading,
    workspaceLoading,
    health,
    selectedScenario,
    initialScenarioId,
    factGate,
    isViewer,
    handleRunAnalysis,
    handlePreview,
  ]);

  return (
    <div className="space-y-6">
      {/* Operational Console Header */}
      {!embedded && <div className="flex flex-col gap-4 border-b border-[#efebef] pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            AI Recovery
          </h1>
          <p className="mt-1.5 max-w-[680px] text-[14px] leading-[1.55] text-[#696969]">
            {isDemo
              ? "Choose an example shipment, compare its delivery options, and review the recommendation. Carrier quotes and bookings are simulated."
              : "Compare routes against your delivery deadline and budget. Review the recommendation before approving a simulated booking."}
          </p>
        </div>

        {/* Live Health Pill */}
        <div className="flex flex-wrap items-center gap-2">
          {health ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium ${
                    liveReady
                      ? "border-[#4a154b]/35 bg-[#f9f0ff] text-[#4a154b]"
                      : "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]"
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      liveReady ? "bg-[#4a154b]" : "bg-[#bba7bc]"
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
              <TooltipContent className="max-w-[260px] bg-[#4a154b] text-white">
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
              className="rounded-full border-[#cc4117]/40 bg-[#fff1ec] px-3 py-1 text-[12px] text-[#a93210]"
            >
              Health check unavailable
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="rounded-full border-[#e6e6e6] bg-[#f7f4f8] px-3 py-1 text-[12px] text-[#696969]"
            >
              Checking runtime…
            </Badge>
          )}
        </div>
      </div>}

      <AgentOverview
        health={health}
        phase={phase}
        events={events}
        proposal={proposal}
      />

      {/* Restoring Saved Run Status / Error */}
      {restoringRun && (
        <div className="flex items-center gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 text-[14px] text-[#696969]">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Restoring saved run <code className="font-mono">{initialRunId}</code>…
        </div>
      )}

      {restoreError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-4 text-[14px] text-[#a93210]"
        >
          <span>{restoreError}</span>
          {initialRunId && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadSavedRun(initialRunId)}
              className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retry restore
            </Button>
          )}
        </div>
      )}

      {restoredRun && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#f7f3f8] p-4"
        >
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#1d1d1d]">
            <History className="size-4 text-[#4a154b]" aria-hidden="true" />
            <span>
              Restored {restoredRun.mode} run{" "}
              <code className="font-mono font-semibold">{restoredRun.id}</code>
            </span>
            <RunStatusBadge status={restoredRun.status} />
            <span className="text-[13px] text-[#696969]">
              ·{" "}
              {formatDateTime(
                restoredRun.createdAt,
                workspaceData?.settings.timezone,
              )}
            </span>
          </div>
          <Link
            href={`/runs/${encodeURIComponent(restoredRun.id)}`}
            className="text-[13px] font-semibold text-[#1d1d1d] hover:underline"
          >
            View run detail
          </Link>
        </div>
      )}

      {/* Friendly config warning when model or public demo is disabled */}
      {health && !liveReady && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[16px] border border-[#bba7bc]/40 bg-[#f4ede4] p-4 text-[14px] text-[#696969]"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <strong className="font-semibold">
              {!health.modelConfigured
                ? "Live model execution is not configured:"
                : "AI investigation is currently paused:"}
            </strong>{" "}
            {!health.modelConfigured
              ? "Server-side model credentials are not active in this environment."
              : "Live analysis is currently paused. Choose Preview comparison to inspect deterministic policy results."}
          </div>
        </div>
      )}

      {isViewer && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 text-[14px] text-[#696969]"
        >
          Your account has <strong className="text-[#1d1d1d]">Viewer</strong>{" "}
          access. You can inspect scenarios and saved runs, while live analysis
          and approval actions require Operator or Manager permissions.
        </div>
      )}

      {/* Scenario loading / error / selector */}
      <div>
        {scenariosLoading ? (
          <div
            className="space-y-4 rounded-[16px] border border-[#efebef] bg-white p-6"
            aria-label="Loading operational scenarios"
          >
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-9 w-36 rounded-full" />
              <Skeleton className="h-9 w-32 rounded-full" />
              <Skeleton className="h-9 w-40 rounded-full" />
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
            <div className="grid gap-4 pt-2 md:grid-cols-2">
              <Skeleton className="h-28 w-full rounded-[14px]" />
              <Skeleton className="h-28 w-full rounded-[14px]" />
            </div>
          </div>
        ) : scenariosError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
          >
            <div>{scenariosError}</div>
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadWorkspaceMetadata()}
              className="h-10 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210] hover:bg-white/90"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Reload scenarios
            </Button>
          </div>
        ) : scenarios.length === 0 ? (
          <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-6 text-[14px] text-[#696969]">
            No shipments are available yet. Refresh or add a shipment to get
            started.
          </div>
        ) : !embedded ? (
          <ScenarioSelector
            scenarios={scenarios}
            selectedId={selectedScenarioId}
            onSelect={handleSelectScenario}
            disabled={isRunning}
            workspaceShipmentIds={workspaceShipmentIds}
          />
        ) : null}
      </div>

      {isSelectedArchived && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#f7f4f8] p-4 text-[14px] text-[#454245]"
        >
          This shipment is archived. Archived shipments cannot be analyzed or
          booked.
        </div>
      )}

      {factGate && selectedShipmentMeta && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-secondary/40 p-4 text-sm"
        >
          <span>
            {selectedShipmentMeta.workflow.closure
              ? "This case is closed. Reopen it to continue."
              : "Human verification is required before this case can be analyzed."}
          </span>
          <Button asChild>
            <Link
              href={`/cases/${encodeURIComponent(selectedShipmentMeta.id)}`}
            >
              Review case checkpoints
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      )}
      {/* Action Bar: Preview / Run / Stop / Retry */}
      {selectedScenario && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e6e6e6] bg-white p-4 sm:px-6">
          <div className="text-[14px] text-[#454245]">
            <span className="font-semibold text-[#1d1d1d]">Active case:</span>{" "}
            {selectedScenario.title}{" "}
            <span className="text-[#696969]">
              ({selectedScenario.shipment.origin} →{" "}
              {selectedScenario.shipment.destination})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={isRunning || isSelectedArchived || factGate}
              onClick={() => void handlePreview()}
              className="h-11 rounded-full border-0 bg-[#f9f0ff] px-6 text-[14px] font-semibold text-[#4a154b]"
            >
              Preview comparison
            </Button>

            {!isViewer && (
              <>
                <Button
                  type="button"
                  disabled={
                    isRunning || !liveReady || isSelectedArchived || factGate
                  }
                  onClick={() => void handleRunAnalysis()}
                  className="cta-primary-pill h-11 px-6 text-[14px] font-semibold"
                >
                  {isRunning ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      Analyzing…
                    </>
                  ) : (phase === "success" && !proposal?.runId.startsWith("preview-")) ||
                    phase === "cancelled" ||
                    phase === "error" ? (
                    <>
                      <RefreshCw className="size-4" aria-hidden="true" />
                      Retry analysis
                    </>
                  ) : (
                    <>
                      <Play
                        className="size-4 fill-current"
                        aria-hidden="true"
                      />
                      Run analysis
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!isRunning}
                  onClick={handleStop}
                  className="h-11 rounded-full border-[#d8d0d9] bg-white px-5 text-[14px] font-semibold text-[#1d1d1d] hover:bg-[#f7f4f8] disabled:opacity-45"
                >
                  <Square
                    className="size-3.5 fill-current"
                    aria-hidden="true"
                  />
                  Stop
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {events.some((event) => event.type === "needs_input") && (
        <div role="status" className="rounded-2xl border bg-secondary p-5"><h3 className="font-semibold">The investigation needs your input</h3><p className="mt-2 text-sm">{events.find((event) => event.type === "needs_input")?.message}</p><p className="mt-2 text-xs text-muted-foreground">Answer in the case checkpoint above, verify the updated facts, then start a new investigation. No booking was made.</p></div>
      )}
      {restoredRun?.eligibilityReason && <p role="status" className="rounded-2xl border bg-secondary p-4 text-sm">{restoredRun.eligibilityReason}</p>}
      {/* Live and recorded tool summaries; never synthesize tool activity. */}
      {(
        <div>
          {proposal?.runId.startsWith("preview-") ? (
            <p
              role="status"
              className="rounded-[16px] border border-[#e6e6e6] bg-[#f7f3f8] p-5 text-sm"
            >
              Deterministic comparison · calculated from deterministic policy math. No
              AI or MCP run occurred. Booking is disabled in preview runs.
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
      )}

      {booking && selectedShipmentMeta && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-secondary/40 p-5">
          <p className="text-sm font-medium">
            Booking recorded. A person still needs to verify the receipt and
            close this case.
          </p>
          <Button asChild>
            <Link
              href={`/cases/${encodeURIComponent(selectedShipmentMeta.id)}`}
            >
              Verify booking outcome
              <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
      {/* Proposal Results (Verdict + Warnings + Table + Charts + Approval/Booking) */}
      {proposal && (
        <div className="space-y-6">
          {/* Injection / Risk Banner */}
          {(proposal.report.injectionFlagged ||
            proposal.report.risks.length > 0) && (
            <div
              role="alert"
              className={`rounded-[16px] border p-5 ${
                proposal.report.injectionFlagged
                  ? "border-[#cc4117]/45 bg-[#fff1ec] text-[#a93210]"
                  : "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]"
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
          <div className="rounded-[16px] border border-[#e6e6e6] bg-white p-6 sm:p-8">
            <div className="prism-rim-bar -mx-6 -mt-6 mb-6 h-1 rounded-t-[18px] sm:-mx-8 sm:-mt-8" />

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#efebef] pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className={
                      proposal.report.decision === "recommend_reroute"
                        ? "rounded-[8px] border border-[#4a154b]/40 bg-[#f9f0ff] text-[12px] font-semibold text-[#4a154b]"
                        : proposal.report.decision === "hold"
                          ? "rounded-[8px] border border-[#d8d0d9] bg-[#f7f4f8] text-[12px] font-semibold text-[#1d1d1d]"
                          : "rounded-[8px] border border-[#bba7bc]/40 bg-[#f4ede4] text-[12px] font-semibold text-[#696969]"
                    }
                  >
                    {formatDecisionLabel(proposal.report.decision)}
                  </Badge>

                  {proposal.report.chosenRouteId && (
                    <span className="font-mono text-[13px] font-semibold text-[#1d1d1d]">
                      Selected lane: {proposal.report.chosenRouteId}
                    </span>
                  )}

                  {booking ? (
                    <Badge className="rounded-[8px] bg-[#4a154b] text-[12px] text-white">
                      Simulated booking confirmed
                    </Badge>
                  ) : proposal.report.decision === "recommend_reroute" ? (
                    <Badge
                      variant="outline"
                      className="rounded-[8px] border-[#bba7bc]/50 bg-[#f4ede4] text-[12px] text-[#696969]"
                    >
                      {proposal.runId.startsWith("preview-") ||
                      restoredRun?.mode === "preview"
                        ? "Preview only · booking disabled"
                        : proposal.proposalToken
                          ? "Awaiting your approval"
                          : "Proposal token expired or closed"}
                    </Badge>
                  ) : null}
                </div>

                <h3 className="mt-3 font-sora text-[24px] leading-[1.25] text-[#1d1d1d] sm:text-[28px]">
                  {proposal.report.decision === "recommend_reroute" &&
                  chosenOption
                    ? `Reroute via ${chosenOption.carrier} (${chosenOption.routeId})`
                    : proposal.report.decision === "hold"
                      ? "Hold existing shipment route"
                      : "Escalate shipment to operations lead"}
                </h3>
              </div>

              {/* Savings & Approve Trigger */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="rounded-[12px] border border-[#efebef] bg-[#fcfafc] px-4 py-2.5 text-right">
                  <div className="text-[11.5px] font-medium text-[#696969]">
                    Estimated cost reduction
                  </div>
                  <div className="font-sora text-[20px] text-[#1d1d1d]">
                    {formatCentsExact(proposal.savingsCents)}
                  </div>
                </div>

                {canOfferBooking && !booking && (
                  <Button
                    type="button"
                    onClick={() => setDialogOpen(true)}
                    className="cta-primary-pill h-11 px-6 text-[14px] font-semibold"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Approve &amp; simulate booking
                  </Button>
                )}
              </div>
            </div>

            {/* Simulated Booking Confirmation Banner */}
            {booking && (
              <div
                role="status"
                className="mt-5 rounded-[16px] border border-[#4a154b]/45 bg-[#f9f0ff] p-5 text-[#4a154b]"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-sora text-[17px] text-[#1d1d1d]">
                        Simulated booking confirmed
                      </span>
                      <Badge className="rounded-[8px] bg-[#4a154b] text-[11.5px] text-white">
                        Simulated booking
                      </Badge>
                    </div>
                    <p className="mt-1 text-[14px] text-[#4a154b]">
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
            )}

            {/* Rationale + Evidence + Notice Draft */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="typeset typeset-chat">
                  <h4>Decision rationale</h4>
                  <p>{proposal.report.rationale}</p>
                </div>

                <div>
                  <h4 className="font-sora text-[16px] text-[#1d1d1d]">
                    {proposal.runId.startsWith("preview-")
                      ? "Comparison evidence"
                      : "Verified tool evidence"}
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {proposal.report.evidence.map((ev, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-[12px] border border-[#efebef] bg-[#fcfafc] px-3.5 py-2.5 text-[14px]"
                      >
                        <code className="mt-0.5 shrink-0 rounded-md border border-[#e6e6e6] bg-white px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#1d1d1d]">
                          {ev.tool}
                        </code>
                        <span className="leading-[1.5] text-[#454245]">
                          {ev.fact}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
                {proposal.report.customerNoticeDraft && (
                  <div className="rounded-[16px] border border-[#efebef] bg-[#f7f3f8] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1d1d1d]">
                      <FileText
                        className="size-4 text-[#4a154b]"
                        aria-hidden="true"
                      />
                      Customer notice draft
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-[14px] leading-[1.6] text-[#454245]">
                      {proposal.report.customerNoticeDraft}
                    </p>
                  </div>
                )}

                {!proposal.runId.startsWith("preview-") && (
                  <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4 text-[13px] text-[#696969]">
                    <div className="mb-2 font-semibold text-[#1d1d1d]">
                      Run telemetry
                    </div>
                    <dl className="grid grid-cols-2 gap-y-1.5">
                      <dt>Run ID</dt>
                      <dd className="truncate text-right font-mono text-[#1d1d1d]">
                        {proposal.runId}
                      </dd>
                      <dt>Latency</dt>
                      <dd className="text-right font-mono text-[#1d1d1d]">
                        {formatDurationMs(proposal.durationMs)}
                      </dd>
                      <dt>Token usage</dt>
                      <dd className="text-right font-mono text-[#1d1d1d]">
                        {proposal.usage.inputTokens.toLocaleString()} in /{" "}
                        {proposal.usage.outputTokens.toLocaleString()} out
                      </dd>
                      <dt>Langfuse trace</dt>
                      <dd className="truncate text-right font-mono text-[#1d1d1d]">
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
    </div>
  );
}
