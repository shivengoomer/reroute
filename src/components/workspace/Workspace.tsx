"use client";

import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { toast } from "sonner";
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
import { fetchRunDetail, rejectRunProposal } from "@/frontend/saas-api";
import {
  formatCentsExact,
  formatDateTime,
  formatDay,
  formatDecisionLabel,
  formatDurationMs,
  formatEvidenceSourceLabel,
  formatHumanProse,
} from "@/frontend/format";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { RunStatusBadge } from "@/components/workspace/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileText,
  History,
  Info,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
  onRecordOutcome,
}: {
  initialScenarioId?: string;
  initialRunId?: string;
  autoStart?: "preview" | "live";
  embedded?: boolean;
  onRecordOutcome?: () => void;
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
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejecting, setRejecting] = React.useState(false);
  const [rejectError, setRejectError] = React.useState<string | null>(null);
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
      toast.success("Cost comparison ready.");
      void reload();
    } catch (error) {
      if (seq !== runSequenceRef.current || controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : "Preview unavailable.";
      setRunError(message);
      toast.error(message);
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
    toast.info("Analysis stopped.");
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

    const result: { proposal: Proposal | null } = { proposal: null };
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
            result.proposal = event.proposal;
            setProposal(event.proposal);
          } else if (event.type === "needs_input") {
            needsInput = true;
          } else if (event.type === "error") {
            const message = event.message ?? "Analysis terminated with an error.";
            if (!streamErrored) toast.error(message);
            streamErrored = true;
            setRunError(message);
          }
        },
        controller.signal,
      );

      if (runSequenceRef.current !== seq || controller.signal.aborted) {
        return;
      }

      if (needsInput) {
        setPhase("success");
        toast.info("The review needs more information. Check the open question.");
        await reload();
      } else if (streamErrored) {
        setPhase("error");
        void reload();
      } else if (result.proposal) {
        setPhase("success");
        if (result.proposal.reviewWarning) {
          toast.warning("Review complete. Check the calculator result and review warning.");
        } else {
          toast.success("AI review complete.");
        }
        void reload();
      } else {
        const message = "The agent stream ended without returning a structured decision proposal.";
        setRunError(message);
        toast.error(message);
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
      toast.error(message);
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

  const [submissionOpen, setSubmissionOpen] = React.useState(false);
  const [submittedRunId, setSubmittedRunId] = React.useState<string | null>(null);
  const [submittingProposal, setSubmittingProposal] = React.useState(false);
  const [submissionError, setSubmissionError] = React.useState<string | null>(null);
  const currentCaseStatus = selectedShipmentMeta?.caseStatus;
  const inManagerReview = currentCaseStatus === "PENDING_APPROVAL" || currentCaseStatus === "APPROVED" ||
    Boolean(submittedRunId && selectedShipmentMeta?.latestRunId === submittedRunId && currentCaseStatus === "DECIDED");
  const approvedAwaitingBooking = currentCaseStatus === "APPROVED" || Boolean(restoredRun?.approvedAt && restoredRun.id === proposal?.runId);
  const canSubmitProposal = !isViewer && !factGate && !inManagerReview && currentCaseStatus === "DECIDED" &&
    proposal?.report.decision === "recommend_reroute" && !proposal.runId.startsWith("preview-") &&
    selectedShipmentMeta?.latestRunId === proposal.runId;

  async function requestManagerApproval(runId: string) {
    if (submittingProposal) return;
    setSubmittingProposal(true);
    setSubmissionError(null);
    try {
      const response = await fetch(`/api/runs/${encodeURIComponent(runId)}/submit`, { method: "POST" });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : "Could not submit the proposal.");
      }
      setSubmittedRunId(runId);
      setSubmissionOpen(false);
      toast.success("Proposal saved and sent for manager review.");
      await reload();
      window.dispatchEvent(new Event("reroute:workspace-changed"));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit the proposal.";
      setSubmissionError(message);
      toast.error(message);
    } finally {
      setSubmittingProposal(false);
    }
  }

  const canApprove = hasWorkspacePermission(workspaceData?.user?.role, "approve");
  const canOfferBooking =
    canApprove &&
    inManagerReview &&
    !factGate &&
    proposal !== null &&
    proposal.runId === selectedShipmentMeta?.latestRunId &&
    proposal.report.decision === "recommend_reroute" &&
    typeof proposal.proposalToken === "string" &&
    proposal.proposalToken.length > 0 &&
    chosenOption !== null &&
    !(restoredRun && restoredRun.mode === "preview");

  async function rejectProposal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proposal || !canOfferBooking || approvedAwaitingBooking || rejecting) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (reason.length < 3) {
      setRejectError("Enter a reason of at least three characters.");
      return;
    }
    setRejecting(true);
    setRejectError(null);
    try {
      await rejectRunProposal(proposal.runId, reason);
      setRejectOpen(false);
      toast.success("Proposal rejected. The reason is recorded in case history.");
      await Promise.all([reload(), loadSavedRun(proposal.runId)]);
      window.dispatchEvent(new Event("reroute:workspace-changed"));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reject the proposal.";
      setRejectError(message);
      toast.error(message);
    } finally {
      setRejecting(false);
    }
  }

  const handleApproveQuote = React.useCallback(async () => {
    if (!proposal || !proposal.proposalToken || !chosenOption || !canApprove)
      return;
    if (isApproving || isBooking) return;

    setIsApproving(true);
    setBookingError(null);
    const targetRunId = proposal.runId;

    try {
      const latest = await fetchRunDetail(targetRunId);
      if (latest.booking) {
        setBooking(latest.booking);
        void reload();
        return;
      }
      const current = latest.proposal;
      if (!current?.proposalToken || current.report.chosenRouteId !== chosenOption.routeId ||
          !current.options.some((option) => option.routeId === chosenOption.routeId && option.bookingCostCents === chosenOption.bookingCostCents)) {
        throw new Error("The quote changed. Open the current proposal before approving.");
      }
      const res = await approveReroute({
        proposalToken: current.proposalToken,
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
      setIsBooking(true);
      const confirmed = await bookReroute({
        approvalToken: res.approvalToken,
        routeId: chosenOption.routeId,
        costCents: chosenOption.bookingCostCents,
      });
      setBooking(confirmed);
      toast.success("Simulated booking confirmed.");
      void reload();
    } catch (err) {
      void reload();
      const message = err instanceof Error ? err.message : "Approval request failed.";
      setBookingError(message);
      toast.error(message);
    } finally {
      setIsApproving(false);
      setIsBooking(false);
    }
  }, [canApprove, chosenOption, isApproving, isBooking, proposal, reload]);

  const handleConfirmBooking = React.useCallback(async () => {
    if (!proposal || !chosenOption || !approval || !canApprove) return;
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
      const message = "Approval expired or quote changed. Please review and approve again.";
      setBookingError(message);
      toast.error(message);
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
      toast.success("Simulated booking confirmed.");
      void reload();
    } catch (err) {
      const message = err instanceof Error
          ? err.message
          : "Simulated booking failed. You can retry with your existing approval.";
      setBookingError(message);
      toast.error(message);
    } finally {
      setIsBooking(false);
    }
  }, [
    approval,
    chosenOption,
    isApproving,
    isBooking,
    canApprove,
    proposal,
    reload,
  ]);

  const handleClearExpiredApproval = React.useCallback(() => {
    setApproval(null);
    const message = "Approval expired or quote changed. Please review and approve again.";
    setBookingError(message);
    toast.error(message);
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
      inManagerReview ||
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
    inManagerReview,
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
                      ? "border-[#111111]/35 bg-[#F0EDE8] text-[#111111]"
                      : "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]"
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      liveReady ? "bg-[#111111]" : "bg-[#bba7bc]"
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
              <TooltipContent className="max-w-[260px] bg-[#111111] text-white">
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
              className="rounded-full border-[#e6e6e6] bg-[#F7F5F2] px-3 py-1 text-[12px] text-[#696969]"
            >
              Checking runtime…
            </Badge>
          )}
        </div>
      </div>}



      {/* Restoring Saved Run Status / Error */}
      {restoringRun && (
        <div className="flex items-center gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 text-[14px] text-[#696969]">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {inManagerReview ? "Loading submitted quote…" : "Loading saved analysis…"}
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

      {restoredRun && !inManagerReview && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#e6e4e0] bg-[#faf8f4] p-4"
        >
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#111111]">
            <History className="size-4 text-[#615d59]" aria-hidden="true" />
            <span className="font-medium">
              {restoredRun.mode === "live"
                ? "Loaded AI analysis"
                : "Loaded quick cost comparison"}
            </span>
            <RunStatusBadge status={restoredRun.status} />
            <span className="text-[13px] text-[#615d59]">
              ·{" "}
              {formatDateTime(
                restoredRun.createdAt,
                workspaceData?.settings.timezone,
              )}
            </span>
          </div>
          <Link
            href={`/runs/${encodeURIComponent(restoredRun.id)}`}
            className="text-[13px] font-medium text-[#111111] hover:underline"
          >
            Open full report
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
              : "Live analysis is currently paused. Choose Compare costs to see the result of the cost and deadline rules."}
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
          and case changes require Staff, Analyst, or Manager access. Only managers can approve quotes.
        </div>
      )}

      {/* Scenario loading / error / selector */}
      <>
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
      </>

      {isSelectedArchived && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#F7F5F2] p-4 text-[14px] text-[#454245]"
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
      {inManagerReview && proposal && proposal.runId === selectedShipmentMeta?.latestRunId && chosenOption && !booking && (
        <section aria-labelledby="submitted-quote" className="space-y-3 rounded-xl border border-[#dce7f3] bg-white p-4 sm:p-5">
          <div>
            <h3 id="submitted-quote" className="text-base font-semibold text-[#22211f]">{chosenOption.carrier}</h3>
            <p className="mt-1 text-sm text-muted-foreground">Quote {chosenOption.routeId}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 border-y border-[#e6e4e1] py-2.5 text-sm">
            <div><dt className="text-muted-foreground">Exact quote</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{formatCentsExact(chosenOption.bookingCostCents)}</dd></div>
            <div><dt className="text-muted-foreground">Expected arrival</dt><dd className="mt-1 text-lg font-semibold">{formatDay(chosenOption.etaDays)}</dd></div>
          </dl>
          {canOfferBooking ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={() => setDialogOpen(true)}>
                <ShieldCheck aria-hidden="true" />
                {approvedAwaitingBooking ? "Resume simulated booking" : "Review quote and approve"}
              </Button>
              {!approvedAwaitingBooking && (
                <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" onClick={() => {
                  setRejectError(null);
                  setRejectOpen(true);
                }}>Reject proposal</Button>
              )}
            </div>
          ) : !canApprove && (
            <p className="text-sm text-muted-foreground">
              {approvedAwaitingBooking ? "A manager approved this quote. Simulated booking is pending." : "This quote has been submitted. A manager will review it."}
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 border-t border-[#e6e4e1] pt-3 text-sm">
            <div><dt className="text-muted-foreground">Expected late fees</dt><dd className="mt-1 font-semibold tabular-nums">{formatCentsExact(chosenOption.penaltyCents)}</dd></div>
            <div><dt className="text-muted-foreground">Estimated savings</dt><dd className="mt-1 font-semibold tabular-nums">{formatCentsExact(proposal.savingsCents)}</dd></div>
          </dl>
        </section>
      )}

      <Dialog open={rejectOpen} onOpenChange={(open) => { if (!rejecting) setRejectOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject this quote?</DialogTitle>
            <DialogDescription>The reason will appear in case history for the analyst. No booking will be made.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void rejectProposal(event)} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="manager-rejection-reason" className="text-sm font-medium">Rejection reason</label>
              <Textarea id="manager-rejection-reason" name="reason" required minLength={3} maxLength={400} rows={3} disabled={rejecting} />
            </div>
            {rejectError && <p role="alert" className="text-sm text-destructive">{rejectError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={rejecting} onClick={() => setRejectOpen(false)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={rejecting}>{rejecting ? "Rejecting…" : "Confirm rejection"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Action Bar: Preview / Run / Stop / Retry */}
      {selectedScenario && !inManagerReview && !isViewer && (
        <div className="space-y-3 rounded-xl border border-[#e6e6e6] bg-white p-4 sm:px-6">
          <div className="text-[14px] text-[#454245]">
            <span className="font-semibold text-[#1d1d1d]">Active case:</span>{" "}
            {selectedScenario.title}{" "}
            <span className="text-[#696969]">
              ({selectedScenario.shipment.origin} →{" "}
              {selectedScenario.shipment.destination})
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border bg-[#faf8f4] p-4">
              <h3 className="text-sm font-semibold">Quick cost comparison</h3>
              <p className="text-sm text-muted-foreground">See the price, expected late fees, and total for every route. Use this to see whether waiting or rerouting costs less.</p>
            <Button
              type="button"
              variant="secondary"
              disabled={isRunning || isSelectedArchived || factGate || inManagerReview}
              onClick={() => void handlePreview()}
              className="h-11 rounded-full border-0 bg-[#F0EDE8] px-6 text-[14px] font-semibold text-[#111111]"
            >
              Compare costs
            </Button>
            </div>

            {!isViewer && (
              <div className="space-y-2 rounded-xl border bg-[#f0f6f2] p-4">
                <h3 className="text-sm font-semibold">AI evidence review</h3>
                <p className="text-sm text-muted-foreground">AI reads the facts, checks the quotes, and explains the decision. Send an eligible reroute to Approvals for a manager to review.</p>
                <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={
                    isRunning || !liveReady || isSelectedArchived || factGate || inManagerReview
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
                      Run AI again
                    </>
                  ) : (
                    <>
                      <Play
                        className="size-4 fill-current"
                        aria-hidden="true"
                      />
                      Review with AI
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!isRunning}
                  onClick={handleStop}
                  className="h-11 rounded-full border-[#d8d0d9] bg-white px-5 text-[14px] font-semibold text-[#1d1d1d] hover:bg-[#F7F5F2] disabled:opacity-45"
                >
                  <Square
                    className="size-3.5 fill-current"
                    aria-hidden="true"
                  />
                  Stop
                </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {events.some((event) => event.type === "needs_input") && (
        <div role="status" className="rounded-2xl border bg-secondary p-5"><h3 className="font-semibold">The investigation needs your input</h3><p className="mt-2 text-sm">{events.find((event) => event.type === "needs_input")?.message}</p><p className="mt-2 text-xs text-muted-foreground">Answer in the case checkpoint above, verify the updated facts, then start a new investigation. No booking was made.</p></div>
      )}
      {restoredRun?.eligibilityReason && <p role="status" className="rounded-2xl border bg-secondary p-4 text-sm">{restoredRun.eligibilityReason}</p>}
      {phase !== "initial" && !proposal && (
        <ExecutionTimeline phase={phase} events={events} streamedText={streamedText} errorMessage={runError} />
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
          {/* Decision Verdict Card */}
          <div className="rounded-[16px] border border-[#e6e6e6] bg-white p-6 sm:p-8">
            <div className="prism-rim-bar -mx-6 -mt-6 mb-6 h-1 rounded-t-[18px] sm:-mx-8 sm:-mt-8" />

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#efebef] pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className={
                      proposal.report.decision === "recommend_reroute"
                        ? "rounded-full border border-[#111111]/20 bg-[#f5f3ef] text-[12px] font-semibold text-[#111111]"
                        : proposal.report.decision === "hold"
                          ? "rounded-full border border-[#e2ded7] bg-[#faf8f4] text-[12px] font-semibold text-[#111111]"
                          : "rounded-full border border-[#e8dcc8] bg-[#fdf9f0] text-[12px] font-semibold text-[#6b4e1b]"
                    }
                  >
                    {formatDecisionLabel(proposal.report.decision)}
                  </Badge>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${
                      !proposal.runId.startsWith("preview-") &&
                      restoredRun?.mode !== "preview"
                        ? "border-[#d6e4de] bg-[#eef6f2] text-[#245d4b]"
                        : "border-[#e2ded7] bg-[#faf8f4] text-[#524e49]"
                    }`}
                  >
                    {!proposal.runId.startsWith("preview-") &&
                    restoredRun?.mode !== "preview" ? (
                      <Sparkles className="size-3" aria-hidden="true" />
                    ) : (
                      <Calculator className="size-3" aria-hidden="true" />
                    )}
                    {!proposal.runId.startsWith("preview-") &&
                    restoredRun?.mode !== "preview"
                      ? "Analyzed by AI"
                      : "Policy cost check (no AI)"}
                  </span>

                  {proposal.report.chosenRouteId && (
                    <span className="font-mono text-[13px] font-semibold text-[#111111]">
                      Lane {proposal.report.chosenRouteId}
                    </span>
                  )}

                  {!booking && proposal.report.decision === "recommend_reroute" ? (
                    <Badge
                      variant="outline"
                      className="rounded-[8px] border-[#bba7bc]/50 bg-[#f4ede4] text-[12px] text-[#696969]"
                    >
                      {proposal.runId.startsWith("preview-") ||
                      restoredRun?.mode === "preview"
                        ? "Preview only · booking disabled"
                        : restoredRun?.rejectionReason ? "Proposal rejected"
                        : approvedAwaitingBooking ? "Approved · Booking pending"
                        : inManagerReview ? "Submitted · Awaiting manager"
                        : currentCaseStatus === "DECIDED" ? "Draft proposal" : "Historical proposal"}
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
                <div className="rounded-xl border border-[#e6e4e0] bg-[#faf8f4] px-4 py-2.5 text-right">
                  <div className="text-[11.5px] font-medium text-[#615d59]">
                    Estimated savings
                  </div>
                  <div className="font-mono text-[20px] font-semibold tabular-nums text-[#245d4b]">
                    {formatCentsExact(proposal.savingsCents)}
                  </div>
                </div>

                {canSubmitProposal && proposal && (
                  <Button type="button" onClick={() => {
                    setSubmissionError(null);
                    setSubmissionOpen(true);
                  }}>Send to manager</Button>
                )}
                {inManagerReview && !booking && (
                  <Button asChild variant="outline"><Link href="/approvals">{canApprove ? "Back to approvals" : "Track in Approvals"}</Link></Button>
                )}
              </div>
            </div>

            {restoredRun?.rejectionReason && <p role="status" className="rounded-xl border bg-muted/40 p-3 text-sm">Manager’s reason: {restoredRun.rejectionReason}</p>}
            {inManagerReview && !booking && (
              <p role="status" className="rounded-xl border border-[#e8deea] bg-[#fbf8fc] p-3 text-sm">
                {approvedAwaitingBooking ? "Manager approval is saved. A manager can resume the simulated booking." : "This exact proposal is saved in Approvals. A manager can review it when ready."}
              </p>
            )}
            {chosenOption && (
              <Dialog open={submissionOpen} onOpenChange={(open) => { if (!submittingProposal) setSubmissionOpen(open); }}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Submit this quote for approval?</DialogTitle>
                    <DialogDescription>A manager will review this exact carrier, price, and arrival estimate before booking.</DialogDescription>
                  </DialogHeader>
                  <dl className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
                    <div><dt className="text-muted-foreground">Carrier and route</dt><dd className="font-semibold">{chosenOption.carrier} · {chosenOption.routeId}</dd></div>
                    <div><dt className="text-muted-foreground">Booking quote</dt><dd className="font-semibold">{formatCentsExact(chosenOption.bookingCostCents)}</dd></div>
                    <div><dt className="text-muted-foreground">Arrival</dt><dd>{formatDay(chosenOption.etaDays)}</dd></div>
                    <div><dt className="text-muted-foreground">Estimated savings</dt><dd>{formatCentsExact(proposal.savingsCents)}</dd></div>
                  </dl>
                  {submissionError && <p role="alert" className="text-sm text-destructive">{submissionError}</p>}
                  <DialogFooter>
                    <Button variant="outline" disabled={submittingProposal} onClick={() => setSubmissionOpen(false)}>Cancel</Button>
                    <Button disabled={submittingProposal} onClick={() => void requestManagerApproval(proposal.runId)}>
                      {submittingProposal ? "Saving proposal…" : "Submit to Approvals"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {/* Simulated Booking Confirmation Banner */}
            {booking && (
              <div
                role="status"
                className="mt-5 rounded-[16px] border border-[#111111]/45 bg-[#F0EDE8] p-5 text-[#111111]"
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
                      <Badge className="rounded-[8px] bg-[#111111] text-[11.5px] text-white">
                        Simulated booking
                      </Badge>
                    </div>
                    <p className="mt-1 text-[14px] text-[#111111]">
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

            <section aria-label="How this was decided" className="mt-6 rounded-xl border bg-muted/20 p-4">
              <h4 className="text-sm font-semibold">How this was decided</h4>
              {proposal.reviewWarning && <p role="alert" className="mt-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900">
                {proposal.reviewWarning === "AI_DISAGREED" ? "AI disagreed with the calculator. The calculator’s recommendation is shown." : "AI could not finish its review. The calculator’s recommendation is shown."}
              </p>}
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium">Calculator</p>
                  <p className="mt-1 text-sm text-muted-foreground">Keep current route: {formatCentsExact(proposal.baseline.totalCents)}. {chosenOption && `Recommended quote ${chosenOption.routeId}: ${formatCentsExact(chosenOption.bookingCostCents)} booking + ${formatCentsExact(chosenOption.penaltyCents)} late fee.`}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">{proposal.reviewWarning || proposal.runId.startsWith("preview-") ? "Decision summary" : "AI explanation"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{formatHumanProse(proposal.report.rationale)}</p>
                </div>
              </div>
            </section>
            {/* Rationale + Evidence + Notice Draft */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <h4 className="font-sora text-[16px] font-semibold text-[#111111]">
                    Checked facts &amp; sources
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {proposal.report.evidence.map((ev, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-[#ece9e4] bg-[#faf8f4] px-3.5 py-2.5 text-[13.5px]"
                      >
                        <span
                          title={ev.tool}
                          className="mt-0.5 shrink-0 rounded-md border border-[#e2ded7] bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#111111]"
                        >
                          {formatEvidenceSourceLabel(ev.tool)}
                        </span>
                        <span className="leading-[1.5] text-[#3d3a36]">
                          {formatHumanProse(ev.fact)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
                {proposal.report.customerNoticeDraft && (
                  <div className="rounded-[16px] border border-[#e6e4e0] bg-[#faf8f4] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#111111]">
                      <FileText
                        className="size-4 text-[#245d4b]"
                        aria-hidden="true"
                      />
                      Suggested customer update
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-[1.6] text-[#524e49]">
                      {proposal.report.customerNoticeDraft}
                    </p>
                  </div>
                )}

                {!proposal.runId.startsWith("preview-") && (
                  <details className="rounded-[16px] border border-[#e6e4e0] bg-[#faf8f4] px-4 py-3 text-[12.5px] text-[#615d59]">
                    <summary className="cursor-pointer font-medium text-[#3d3a36]">
                      Technical details
                    </summary>
                    <dl className="mt-2.5 grid grid-cols-2 gap-y-1.5">
                      <dt>Run ID</dt>
                      <dd className="truncate text-right font-mono text-[#111111]">
                        {proposal.runId}
                      </dd>
                      <dt>Latency</dt>
                      <dd className="text-right font-mono text-[#111111]">
                        {formatDurationMs(proposal.durationMs)}
                      </dd>
                      <dt>Token usage</dt>
                      <dd className="text-right font-mono text-[#111111]">
                        {proposal.usage.inputTokens.toLocaleString()} in /{" "}
                        {proposal.usage.outputTokens.toLocaleString()} out
                      </dd>
                      <dt>Langfuse trace</dt>
                      <dd className="truncate text-right font-mono text-[#111111]">
                        {proposal.traceId ?? "Disabled / none"}
                      </dd>
                    </dl>
                  </details>
                )}
              </div>
            </div>
          </div>

          {proposal.runId.startsWith("preview-") && <p className="text-sm text-muted-foreground">Costs were calculated from verified facts. Start an AI evidence review to request approval for an eligible reroute.</p>}
          {onRecordOutcome && (proposal.report.decision === "hold" || proposal.report.decision === "escalate") && (
            <Button onClick={onRecordOutcome} variant="outline">Record the outcome <ArrowRight aria-hidden="true" /></Button>
          )}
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
              alreadyApproved={approvedAwaitingBooking}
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
      <details className="rounded-xl border bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold">AI evidence and tool activity</summary>
        <div className="mt-4 space-y-4">
          <AgentOverview health={health} phase={phase} events={events} proposal={proposal} />
          {proposal && !proposal.runId.startsWith("preview-") && (
            <ExecutionTimeline phase={phase} events={events} streamedText={streamedText} errorMessage={runError} />
          )}
        </div>
      </details>
    </div>
  );
}
