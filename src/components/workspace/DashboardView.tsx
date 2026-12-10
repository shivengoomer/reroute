"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Clock,
  FolderOpen,
  History,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  formatCurrencyCents,
  formatDateTime,
  inferShipmentCurrency,
} from "@/frontend/format";
import type { ShipmentCurrency } from "@/lib/saas-contracts";
import { workflowStage } from "@/lib/workflow-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Bar, BarChart, Cell, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SourceBadge as DataSourceBadge } from "@/components/ui/source-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RecoveryQueue } from "./RecoveryQueue";
import { CorridorMapCard } from "./CorridorMapCard";
import { IndianWalkthroughCard } from "./IndianWalkthroughCard";
import { SourceBadge, TierBadge } from "./StatusBadge";
import { useWorkspace } from "./WorkspaceProvider";

type WorkspaceContextValue = ReturnType<typeof useWorkspace>;
type WorkspaceDataType = NonNullable<WorkspaceContextValue["data"]>;
type ShipmentItem = WorkspaceDataType["shipments"][number];
type RunItem = WorkspaceDataType["runs"][number];
type WorkflowStage = ReturnType<typeof workflowStage>;
type TransportStatus = ShipmentItem["status"];

const WAITING_STAGES = new Set<WorkflowStage>([
  "verify_facts",
  "needs_input",
  "review_decision",
  "awaiting_approval",
  "verify_outcome",
]);

const STAGE_META: Record<
  WorkflowStage,
  { label: string; badgeClass: string; dotColor: string; hint: string }
> = {
  verify_facts: {
    label: "Verify facts",
    badgeClass: "border-[#E5A93C]/40 bg-[#E5A93C]/10 text-[#8A5200]",
    dotColor: "#E5A93C",
    hint: "Confirm case facts before AI analysis",
  },
  needs_input: {
    label: "Needs input",
    badgeClass: "border-[#E5484D]/35 bg-[#E5484D]/10 text-[#9F1D22]",
    dotColor: "#E5484D",
    hint: "Resolve missing route or shipment details",
  },
  ready: {
    label: "Ready for AI",
    badgeClass: "border-[#3AA6B9]/35 bg-[#3AA6B9]/12 text-[#185A66]",
    dotColor: "#3AA6B9",
    hint: "Open case to run AI investigation",
  },
  running: {
    label: "Analyzing",
    badgeClass: "border-[#3AA6B9]/40 bg-[#3AA6B9]/15 text-[#185A66]",
    dotColor: "#3AA6B9",
    hint: "AI investigation in progress",
  },
  review_decision: {
    label: "Review decision",
    badgeClass: "border-[#E5A93C]/40 bg-[#E5A93C]/10 text-[#8A5200]",
    dotColor: "#E5A93C",
    hint: "Review policy outcome inside case",
  },
  awaiting_approval: {
    label: "Awaiting approval",
    badgeClass: "border-[#E5484D]/35 bg-[#E5484D]/10 text-[#9F1D22]",
    dotColor: "#E5484D",
    hint: "Manager approval required before booking",
  },
  verify_outcome: {
    label: "Verify outcome",
    badgeClass: "border-[#3AA6B9]/35 bg-[#3AA6B9]/12 text-[#185A66]",
    dotColor: "#3AA6B9",
    hint: "Confirm delivery and close case",
  },
  closed: {
    label: "Closed",
    badgeClass: "border-black/[0.1] bg-[#F7F5F2] text-[#444444]",
    dotColor: "#111111",
    hint: "Case outcome verified",
  },
  archived: {
    label: "Archived",
    badgeClass: "border-black/[0.08] bg-[#F7F5F2] text-[#555555]",
    dotColor: "#777777",
    hint: "Archived case",
  },
};

const TRANSPORT_STATUS_LABEL: Record<TransportStatus, string> = {
  at_risk: "At risk",
  on_time: "On time",
  booked: "Booked",
  escalated: "Escalated",
  archived: "Archived",
};

interface CaseWithStage {
  shipment: ShipmentItem;
  latestRun: RunItem | undefined;
  stage: WorkflowStage;
}

function getExposureCents(shipment: ShipmentItem): number {
  const delayDays = Math.max(0, shipment.currentEtaDays - shipment.deadlineDays);
  if (delayDays > 0 && shipment.penaltyPerDayCents > 0) {
    return delayDays * shipment.penaltyPerDayCents;
  }
  return 0;
}

function getCostExposure(shipment: ShipmentItem): {
  label: string;
  value: string;
  isPenalty: boolean;
} {
  const currency = inferShipmentCurrency(shipment);
  const delayDays = Math.max(0, shipment.currentEtaDays - shipment.deadlineDays);
  const exposureCents = getExposureCents(shipment);
  if (exposureCents > 0) {
    return {
      label: `${delayDays}d delay exposure`,
      value: formatCurrencyCents(exposureCents, currency),
      isPenalty: true,
    };
  }
  return {
    label: "Budget cap",
    value: formatCurrencyCents(shipment.budgetCapCents, currency),
    isPenalty: false,
  };
}

const emptySubscribe = () => () => {};

export function DashboardView() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const {
    data,
    loading,
    refreshing,
    error,
    user,
    isDemo,
    canMutate,
    pendingApprovalCount,
    reload,
  } = useWorkspace();

  const casesWithStage = useMemo<CaseWithStage[]>(() => {
    if (!data) return [];
    const runById = new Map<string, RunItem>();
    for (const run of data.runs) {
      runById.set(run.id, run);
    }
    return data.shipments.map((shipment) => {
      const latestRun = shipment.latestRunId
        ? runById.get(shipment.latestRunId)
        : undefined;
      return {
        shipment,
        latestRun,
        stage: workflowStage(shipment, latestRun),
      };
    });
  }, [data]);

  const metrics = useMemo(() => {
    let openCount = 0;
    let waitingCount = 0;
    let closedCount = 0;
    let awaitingStageCount = 0;
    const exposureByCurrency: Record<ShipmentCurrency, number> = {
      INR: 0,
      EUR: 0,
      USD: 0,
    };
    let verifyStageCount = 0;
    let quoteStageCount = 0;
    let outcomeStageCount = 0;
    let aiStageCount = 0;

    for (const item of casesWithStage) {
      const isClosedOrArchived =
        item.stage === "closed" || item.stage === "archived";

      if (!isClosedOrArchived) {
        openCount += 1;
        const curr = inferShipmentCurrency(item.shipment);
        exposureByCurrency[curr] += getExposureCents(item.shipment);
      }
      if (WAITING_STAGES.has(item.stage)) {
        waitingCount += 1;
      }
      if (item.stage === "verify_facts" || item.stage === "needs_input") {
        verifyStageCount += 1;
      }
      if (item.stage === "ready" || item.stage === "running") {
        aiStageCount += 1;
      }
      if (
        item.stage === "review_decision" ||
        item.stage === "awaiting_approval"
      ) {
        quoteStageCount += 1;
      }
      if (item.stage === "awaiting_approval") {
        awaitingStageCount += 1;
      }
      if (item.stage === "verify_outcome") {
        outcomeStageCount += 1;
      }
      if (item.stage === "closed") {
        closedCount += 1;
      }
    }

    const formattedExposureParts = (["INR", "EUR", "USD"] as const)
      .filter((c) => exposureByCurrency[c] > 0)
      .map((c) => formatCurrencyCents(exposureByCurrency[c], c));

    return {
      openCount,
      waitingCount,
      awaitingApprovalCount:
        pendingApprovalCount > 0 ? pendingApprovalCount : awaitingStageCount,
      closedCount,
      exposureSummary:
        formattedExposureParts.length > 0
          ? formattedExposureParts.join(" · ")
          : "$0",
      verifyStageCount,
      aiStageCount,
      quoteStageCount,
      outcomeStageCount,
    };
  }, [casesWithStage, pendingApprovalCount]);

  const recentActiveCases = useMemo(() => {
    return casesWithStage
      .filter(
        (item) => item.stage !== "closed" && item.stage !== "archived",
      )
      .slice()
      .sort(
        (a, b) =>
          Date.parse(b.shipment.updatedAt) - Date.parse(a.shipment.updatedAt),
      )
      .slice(0, 5);
  }, [casesWithStage]);

  const recentOutcomes = useMemo(() => {
    return casesWithStage
      .filter(
        (item) => item.stage === "closed" || item.stage === "archived",
      )
      .slice()
      .sort(
        (a, b) =>
          Date.parse(b.shipment.updatedAt) - Date.parse(a.shipment.updatedAt),
      )
      .slice(0, 3);
  }, [casesWithStage]);

  const firstExampleCase = useMemo(() => {
    return (
      casesWithStage.find((item) => item.shipment.source === "example")
        ?.shipment ?? casesWithStage[0]?.shipment ?? null
    );
  }, [casesWithStage]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-4 w-80 rounded-lg" />
          </div>
          <Skeleton className="h-10 w-44 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-32 rounded-[20px]" />
          <Skeleton className="h-32 rounded-[20px]" />
          <Skeleton className="h-32 rounded-[20px]" />
          <Skeleton className="h-32 rounded-[20px]" />
        </div>
        <Skeleton className="h-24 rounded-[20px]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-[20px] lg:col-span-7" />
          <div className="space-y-6 lg:col-span-5">
            <Skeleton className="h-72 rounded-[20px]" />
            <Skeleton className="h-44 rounded-[20px]" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <CardHeader>
          <div className="flex items-center gap-2 text-[#9F1D22]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg font-semibold text-[#111111]">
              Unable to load workspace overview
            </CardTitle>
          </div>
          <CardDescription className="text-sm text-[#555555]">
            {error}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            onClick={() => void reload()}
            className="rounded-full bg-[#111111] px-5 text-white hover:bg-black"
          >
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isGuestView = !user || isDemo;
  const isEmptyPrivateWorkspace = !isDemo && casesWithStage.length === 0;
  const snapshotLabel = isGuestView
    ? "Workspace"
    : data?.settings.workspaceName ?? "Workspace";

  const pipelineSegments = [
    {
      label: "Verify & Input",
      count: metrics.verifyStageCount,
      color: "#E5A93C",
    },
    {
      label: "AI Analysis",
      count: metrics.aiStageCount,
      color: "#3AA6B9",
    },
    {
      label: "Quote Gate",
      count: metrics.quoteStageCount,
      color: "#E5484D",
    },
    {
      label: "Verify & Closed",
      count: metrics.outcomeStageCount + metrics.closedCount,
      color: "#111111",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col gap-4 border-b border-black/[0.06] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#111111]">
              Operations overview
            </h1>
            <DataSourceBadge kind="live" />
            <Badge
              variant="outline"
              className="rounded-full border-black/[0.08] bg-white px-3 py-0.5 font-mono text-[12px] font-medium text-[#555555]"
            >
              {snapshotLabel}
              {refreshing ? " · Refreshing" : ""}
            </Badge>
            {user && !isDemo && !canMutate ? (
              <Badge
                variant="outline"
                className="rounded-full border-[#3AA6B9]/35 bg-[#3AA6B9]/10 px-3 py-0.5 text-[12px] font-medium text-[#185A66]"
              >
                Viewer access
              </Badge>
            ) : null}
          </div>
          <p className="max-w-2xl text-[15px] leading-relaxed text-[#555555]">
            Monitor SLA penalty exposure, verify read-only carrier facts, and
            approve deterministic reroute quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/console"
            className="clay-pill-light inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-medium transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            <Terminal className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
            Agent Console
          </Link>

          {canMutate ? (
            <Link
              href="/intake"
              className="clay-pill-dark inline-flex h-10 items-center justify-center gap-2 px-5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New recovery case
            </Link>
          ) : isGuestView ? (
            <>
              {firstExampleCase ? (
                <Link
                  href={`/cases/${encodeURIComponent(firstExampleCase.id)}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#3AA6B9]/40 bg-[#3AA6B9]/10 px-4 text-sm font-medium text-[#185A66] transition-colors hover:bg-[#3AA6B9]/18"
                >
                  Open example case
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                href="/signup"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-black"
              >
                Create workspace
              </Link>
            </>
          ) : (
            <Link
              href="/cases"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-black"
            >
              View recovery cases
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {error && data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E5484D]/35 bg-[#E5484D]/[0.06] px-4 py-3 text-sm text-[#9F1D22]">
          <span>Could not refresh workspace snapshot: {error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reload()}
            className="rounded-full border-[#E5484D]/35 bg-white text-[#9F1D22] hover:bg-[#F7F5F2]"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : null}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/cases"
          className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <Card className="h-full rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all group-hover:border-black/20 group-hover:shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-[12px] font-medium text-[#555555]">
                Open cases
              </CardTitle>
              <span className="clay-well inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F5F2] text-[#111111]">
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
              </span>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[30px] font-semibold tracking-tight text-[#111111]">
                  {metrics.openCount}
                </span>
                <ArrowUpRight className="h-4 w-4 text-[#555555] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </div>
              <p className="mt-1 text-[12px] text-[#555555]">
                Active shipments in pipeline
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/cases"
          className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <Card className="h-full rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all group-hover:border-black/20 group-hover:shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-[12px] font-medium text-[#555555]">
                Waiting on operator
              </CardTitle>
              <span className="clay-well inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#FBF2DF] text-[#8A5200]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[30px] font-semibold tracking-tight text-[#111111]">
                  {metrics.waitingCount}
                </span>
                <span className="font-mono text-[12px] text-[#8A5200]">
                  {metrics.verifyStageCount} facts · {metrics.quoteStageCount} gate
                  {metrics.outcomeStageCount > 0
                    ? ` · ${metrics.outcomeStageCount} close`
                    : ""}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[#555555]">
                Checkpoints awaiting review
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/approvals"
          className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <Card className="h-full rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all group-hover:border-black/20 group-hover:shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-[12px] font-medium text-[#555555]">
                Awaiting approval
              </CardTitle>
              <span
                className={`clay-well inline-flex h-9 w-9 items-center justify-center rounded-full ${
                  metrics.awaitingApprovalCount > 0
                    ? "bg-[#FCE8E8] text-[#9F1D22]"
                    : "bg-[#E4F4F7] text-[#185A66]"
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[30px] font-semibold tracking-tight text-[#111111]">
                  {metrics.awaitingApprovalCount}
                </span>
                {metrics.awaitingApprovalCount > 0 ? (
                  <span className="rounded-full bg-[#E5484D]/12 px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#9F1D22]">
                    Action needed
                  </span>
                ) : (
                  <span className="font-mono text-[12px] text-[#185A66]">
                    Clear
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] text-[#555555]">
                Quotes locked until exact sign-off
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/cases"
          className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <Card className="h-full rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all group-hover:border-black/20 group-hover:shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-[12px] font-medium text-[#555555]">
                Open SLA exposure
              </CardTitle>
              <span className="clay-well inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E4F4F7] text-[#185A66]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </span>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[22px] font-semibold tracking-tight text-[#111111]">
                  {metrics.exposureSummary}
                </span>
                <span className="shrink-0 font-mono text-[12px] text-[#185A66]">
                  {metrics.closedCount} closed
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[#555555]">
                Penalty at risk across open delays
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Pipeline Stage Telemetry Chart (shadcn Charts / Recharts) */}
      <Card className="rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-[14px] font-semibold text-[#111111]">
                  Recovery pipeline distribution
                </p>
                <DataSourceBadge kind="live" />
              </div>
              <p className="text-[12px] text-[#555555]">
                Live stage breakdown across{" "}
                {pipelineSegments.reduce((acc, s) => acc + s.count, 0)} active
                &amp; closed shipments
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {pipelineSegments.map((seg) => (
                <div key={seg.label} className="inline-flex items-center gap-2 text-[12px]">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[#555555]">{seg.label}</span>
                  <span className="font-mono font-semibold text-[#111111]">
                    {seg.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 h-36 w-full">
            {mounted ? (
              <ChartContainer
                config={
                  {
                    count: { label: "Shipments", color: "#3AA6B9" },
                  } satisfies ChartConfig
                }
                className="h-full w-full"
              >
                <BarChart data={pipelineSegments} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "#555555" }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" radius={[8, 8, 8, 8]} maxBarSize={56}>
                    {pipelineSegments.map((seg) => (
                      <Cell key={seg.label} fill={seg.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-full w-full rounded-[14px]" />
            )}
          </div>
        </CardContent>
      </Card>

      <CorridorMapCard />

      {isEmptyPrivateWorkspace ? (
        <Card className="rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#111111]">
              Start your first recovery case
            </CardTitle>
            <CardDescription className="max-w-xl text-sm text-[#555555]">
              Your private workspace has no shipment cases yet. Submit a delayed
              shipment to verify facts, investigate reroute quotes, and approve
              recovery.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {canMutate ? (
              <Link
                href="/intake"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-black"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New recovery case
              </Link>
            ) : null}
            <Link
              href="/console"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium text-[#111111] transition-colors hover:border-[#111111]"
            >
              Open Agent Console
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <RecoveryQueue />

          {/* Flattened Three Human Checkpoints Rail (balanced in left column) */}
          <Card className="overflow-hidden rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <CardHeader className="border-b border-black/[0.06] pb-4">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
                <CardTitle className="text-base font-semibold text-[#111111]">
                  Human-in-the-loop gates
                </CardTitle>
              </div>
              <CardDescription className="text-[12px] text-[#555555]">
                AI investigates via read-only MCP tools; server policy computes
                every cent.
              </CardDescription>
            </CardHeader>
            <div className="divide-y divide-black/[0.06]">
              <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#111111]">
                    1. Verify facts
                  </p>
                  <p className="text-[12px] text-[#555555]">
                    Confirm shipment ETA, SLA, and carrier quotes before analysis.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F7F5F2] px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#111111]">
                  {metrics.verifyStageCount}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#111111]">
                    2. Exact-quote approval
                  </p>
                  <p className="text-[12px] text-[#555555]">
                    Carrier booking stays locked until explicit operator sign-off.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F7F5F2] px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#111111]">
                  {metrics.quoteStageCount}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#111111]">
                    3. Outcome closure
                  </p>
                  <p className="text-[12px] text-[#555555]">
                    Confirm booking receipt or hold decision to close the case.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F7F5F2] px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#111111]">
                  {metrics.outcomeStageCount}
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Flattened Active Cases Feed */}
          <Card className="overflow-hidden rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-black/[0.06] pb-4">
              <div>
                <CardTitle className="text-base font-semibold text-[#111111]">
                  Recent active cases
                </CardTitle>
                <CardDescription className="text-[12px] text-[#555555]">
                  Latest open shipments by workflow checkpoint
                </CardDescription>
              </div>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-[#111111] hover:bg-[#F7F5F2]"
              >
                All cases
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            {recentActiveCases.length === 0 ? (
              <CardContent className="p-5 text-sm text-[#555555]">
                <p>No active cases in this workspace.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {canMutate ? (
                    <Link
                      href="/intake"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-black"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      New recovery case
                    </Link>
                  ) : null}
                  <Link
                    href="/cases"
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-4 py-1.5 text-[12px] font-medium text-[#111111] hover:border-[#111111]"
                  >
                    Browse cases
                  </Link>
                </div>
              </CardContent>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {recentActiveCases.map(({ shipment, stage }) => {
                  const stageMeta = STAGE_META[stage];
                  const costExposure = getCostExposure(shipment);
                  const caseHref = `/cases/${encodeURIComponent(shipment.id)}`;
                  return (
                    <Link
                      key={shipment.id}
                      href={caseHref}
                      className="block px-5 py-4 transition-colors hover:bg-[#F7F5F2]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[13px] font-semibold text-[#111111]">
                              {shipment.reference}
                            </span>
                            <SourceBadge source={shipment.source} />
                            <TierBadge tier={shipment.customerTier} />
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-[#555555]">
                            {shipment.customerName} · {shipment.origin} →{" "}
                            {shipment.destination}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${stageMeta.badgeClass}`}
                        >
                          {stageMeta.label}
                        </Badge>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="text-[#555555]">
                          {costExposure.label}:{" "}
                          <span
                            className={`font-mono ${
                              costExposure.isPenalty
                                ? "font-semibold text-[#9F1D22]"
                                : "font-medium text-[#111111]"
                            }`}
                          >
                            {costExposure.value}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#185A66]">
                          {stage === "ready" ? "Run AI in case" : "Open case"}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Flattened Recent Outcomes */}
          <Card className="overflow-hidden rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-black/[0.06] pb-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                <CardTitle className="text-base font-semibold text-[#111111]">
                  Recent outcomes
                </CardTitle>
              </div>
              <Link
                href="/history"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-[#111111] hover:bg-[#F7F5F2]"
              >
                History
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>
            {recentOutcomes.length === 0 ? (
              <CardContent className="p-5">
                <p className="text-[13px] text-[#555555]">
                  No closed or archived outcomes yet. Completed recovery decisions
                  and booking records appear in{" "}
                  <Link
                    href="/history"
                    className="font-medium text-[#185A66] underline-offset-2 hover:underline"
                  >
                    History
                  </Link>
                  .
                </p>
              </CardContent>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {recentOutcomes.map(({ shipment, stage }) => (
                  <Link
                    key={shipment.id}
                    href={`/cases/${encodeURIComponent(shipment.id)}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12px] transition-colors hover:bg-[#F7F5F2]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono font-medium text-[#111111]">
                        {shipment.reference} · {shipment.customerName}
                      </p>
                      <p className="truncate text-[#555555]">
                        {STAGE_META[stage].label} · Transport:{" "}
                        {TRANSPORT_STATUS_LABEL[shipment.status]}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[12px] text-[#555555]">
                      {formatDateTime(shipment.updatedAt)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <IndianWalkthroughCard />
    </div>
  );
}
