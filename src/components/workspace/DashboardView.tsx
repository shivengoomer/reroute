"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderOpen,
  History,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { formatCentsExact, formatDateTime } from "@/frontend/format";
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
import { Skeleton } from "@/components/ui/skeleton";
import { RecoveryQueue } from "./RecoveryQueue";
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
  { label: string; badgeClass: string; hint: string }
> = {
  verify_facts: {
    label: "Verify facts",
    badgeClass: "border-[#e6d4f0] bg-[#f9f0ff] text-[#4a154b]",
    hint: "Confirm case facts before AI analysis",
  },
  needs_input: {
    label: "Needs input",
    badgeClass: "border-[#f3d4a0] bg-[#fff8eb] text-[#8a5200]",
    hint: "Resolve missing route or shipment details",
  },
  ready: {
    label: "Ready for AI",
    badgeClass: "border-[#d6e4f5] bg-[#f3f8ff] text-[#1d4e89]",
    hint: "Open case to run AI investigation",
  },
  running: {
    label: "Analyzing",
    badgeClass: "border-[#e6d4f0] bg-[#f9f0ff] text-[#4a154b]",
    hint: "AI investigation in progress",
  },
  review_decision: {
    label: "Review decision",
    badgeClass: "border-[#f3d4a0] bg-[#fff8eb] text-[#8a5200]",
    hint: "Review policy outcome inside case",
  },
  awaiting_approval: {
    label: "Awaiting approval",
    badgeClass: "border-[#e6b8d2] bg-[#fdf2f8] text-[#831843]",
    hint: "Manager approval required before booking",
  },
  verify_outcome: {
    label: "Verify outcome",
    badgeClass: "border-[#cce3d4] bg-[#f2fbf5] text-[#146c38]",
    hint: "Confirm delivery and close case",
  },
  closed: {
    label: "Closed",
    badgeClass: "border-[#dcd6df] bg-[#f7f4f8] text-[#4a484c]",
    hint: "Case outcome verified",
  },
  archived: {
    label: "Archived",
    badgeClass: "border-[#e5dfe8] bg-[#f7f4f8] text-[#616061]",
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

function getCostExposure(shipment: ShipmentItem): {
  label: string;
  value: string;
  isPenalty: boolean;
} {
  const delayDays = Math.max(0, shipment.currentEtaDays - shipment.deadlineDays);
  if (delayDays > 0 && shipment.penaltyPerDayCents > 0) {
    return {
      label: `${delayDays}d delay exposure`,
      value: formatCentsExact(delayDays * shipment.penaltyPerDayCents),
      isPenalty: true,
    };
  }
  return {
    label: "Budget cap",
    value: formatCentsExact(shipment.budgetCapCents),
    isPenalty: false,
  };
}

export function DashboardView() {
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

    for (const item of casesWithStage) {
      if (item.stage !== "closed" && item.stage !== "archived") {
        openCount += 1;
      }
      if (WAITING_STAGES.has(item.stage)) {
        waitingCount += 1;
      }
      if (item.stage === "awaiting_approval") {
        awaitingStageCount += 1;
      }
      if (item.stage === "closed") {
        closedCount += 1;
      }
    }

    return {
      openCount,
      waitingCount,
      awaitingApprovalCount:
        pendingApprovalCount > 0 ? pendingApprovalCount : awaitingStageCount,
      closedCount,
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
            <Skeleton className="h-8 w-40 rounded" />
            <Skeleton className="h-4 w-72 rounded" />
          </div>
          <Skeleton className="h-10 w-44 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
          <div className="space-y-6 lg:col-span-5">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="rounded-2xl border-[#e5dfe8] bg-white shadow-none">
        <CardHeader>
          <div className="flex items-center gap-2 text-[#831843]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg font-semibold text-[#1d1c1d]">
              Unable to load workspace overview
            </CardTitle>
          </div>
          <CardDescription className="text-sm text-[#616061]">
            {error}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            onClick={() => void reload()}
            className="rounded-full bg-[#4a154b] px-5 text-white hover:bg-[#3a103b]"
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
    ? "Example workspace"
    : data?.settings.workspaceName ?? "Workspace";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#e5dfe8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#1d1c1d]">
              Overview
            </h1>
            <Badge
              variant="outline"
              className="rounded-full border-[#e5dfe8] bg-[#f7f4f8] px-2.5 py-0.5 text-xs font-medium text-[#616061]"
            >
              {snapshotLabel}
              {refreshing ? " · Refreshing" : ""}
            </Badge>
            {user && !isDemo && !canMutate ? (
              <Badge
                variant="outline"
                className="rounded-full border-[#e6d4f0] bg-[#f9f0ff] px-2.5 py-0.5 text-xs font-medium text-[#4a154b]"
              >
                Viewer access
              </Badge>
            ) : null}
          </div>
          <p className="max-w-2xl text-sm text-[#616061]">
            Manage shipment recovery cases, review human checkpoints, and
            track carrier booking approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canMutate ? (
            <Link
              href="/intake"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#4a154b] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3a103b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New recovery case
            </Link>
          ) : isGuestView ? (
            <>
              {firstExampleCase ? (
                <Link
                  href={`/cases/${encodeURIComponent(firstExampleCase.id)}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#e6d4f0] bg-[#f9f0ff] px-4 text-sm font-medium text-[#4a154b] transition-colors hover:bg-[#f1e0fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
                >
                  Open example case
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                href="/auth?mode=register"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#4a154b] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3a103b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
              >
                Create workspace
              </Link>
            </>
          ) : (
            <Link
              href="/cases"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#e6d4f0] bg-[#f9f0ff] px-4 text-sm font-medium text-[#4a154b] transition-colors hover:bg-[#f1e0fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
            >
              View recovery cases
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {error && data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e6b8d2] bg-[#fdf2f8] px-4 py-3 text-sm text-[#831843]">
          <span>Could not refresh workspace snapshot: {error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reload()}
            className="rounded-full border-[#e6b8d2] bg-white text-[#831843] hover:bg-[#f9f0ff]"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/cases"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
        >
          <Card className="h-full rounded-2xl border-[#e5dfe8] bg-white shadow-none transition-colors group-hover:border-[#4a154b]/40 group-hover:bg-[#f7f4f8]/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-[#616061]">
                Open cases
              </CardTitle>
              <FolderOpen
                className="h-4 w-4 text-[#4a154b]"
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#1d1c1d]">
                {metrics.openCount}
              </div>
              <p className="mt-1 text-xs text-[#616061]">
                Excludes closed and archived
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/cases"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
        >
          <Card className="h-full rounded-2xl border-[#e5dfe8] bg-white shadow-none transition-colors group-hover:border-[#4a154b]/40 group-hover:bg-[#f7f4f8]/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-[#616061]">
                Waiting on you
              </CardTitle>
              <Clock className="h-4 w-4 text-[#4a154b]" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#1d1c1d]">
                {metrics.waitingCount}
              </div>
              <p className="mt-1 text-xs text-[#616061]">
                Fact checks, approvals, or closure
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/approvals"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
        >
          <Card className="h-full rounded-2xl border-[#e5dfe8] bg-white shadow-none transition-colors group-hover:border-[#4a154b]/40 group-hover:bg-[#f7f4f8]/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-[#616061]">
                Awaiting approval
              </CardTitle>
              <ShieldCheck
                className="h-4 w-4 text-[#4a154b]"
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#1d1c1d]">
                {metrics.awaitingApprovalCount}
              </div>
              <p className="mt-1 text-xs text-[#616061]">
                Quotes held for booking sign-off
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/history"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
        >
          <Card className="h-full rounded-2xl border-[#e5dfe8] bg-white shadow-none transition-colors group-hover:border-[#4a154b]/40 group-hover:bg-[#f7f4f8]/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-[#616061]">
                Closed outcomes
              </CardTitle>
              <CheckCircle2
                className="h-4 w-4 text-[#4a154b]"
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#1d1c1d]">
                {metrics.closedCount}
              </div>
              <p className="mt-1 text-xs text-[#616061]">
                Verified case resolutions
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {isEmptyPrivateWorkspace ? (
        <Card className="rounded-2xl border-[#e5dfe8] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#1d1c1d]">
              Start your first recovery case
            </CardTitle>
            <CardDescription className="max-w-xl text-sm text-[#616061]">
              Your private workspace has no shipment cases yet. Submit a delayed
              shipment to verify facts, investigate reroute quotes, and approve
              recovery.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {canMutate ? (
              <Link
                href="/intake"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#4a154b] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3a103b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New recovery case
              </Link>
            ) : null}
            <Link
              href="/console"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#e6d4f0] bg-[#f9f0ff] px-4 text-sm font-medium text-[#4a154b] transition-colors hover:bg-[#f1e0fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] focus-visible:ring-offset-2"
            >
              Examples
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <RecoveryQueue />
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-5">
          <Card className="rounded-2xl border-[#e5dfe8] bg-white shadow-none">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base font-semibold text-[#1d1c1d]">
                  Recent active cases
                </CardTitle>
                <CardDescription className="text-xs text-[#616061]">
                  Latest open shipments by workflow step
                </CardDescription>
              </div>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#4a154b] hover:bg-[#f9f0ff]"
              >
                All cases
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentActiveCases.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#e5dfe8] bg-[#f7f4f8] p-4 text-sm text-[#616061]">
                  <p>No active cases in this workspace.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canMutate ? (
                      <Link
                        href="/intake"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#4a154b] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3a103b]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        New recovery case
                      </Link>
                    ) : null}
                    <Link
                      href="/cases"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e6d4f0] bg-[#f9f0ff] px-3.5 py-1.5 text-xs font-medium text-[#4a154b] hover:bg-[#f1e0fc]"
                    >
                      Browse cases
                    </Link>
                  </div>
                </div>
              ) : (
                recentActiveCases.map(({ shipment, stage }) => {
                  const stageMeta = STAGE_META[stage];
                  const costExposure = getCostExposure(shipment);
                  const caseHref = `/cases/${encodeURIComponent(shipment.id)}`;
                  return (
                    <Link
                      key={shipment.id}
                      href={caseHref}
                      className="block rounded-2xl border border-[#e5dfe8] bg-white p-3.5 transition-colors hover:border-[#4a154b]/40 hover:bg-[#f7f4f8]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#1d1c1d]">
                              {shipment.reference}
                            </span>
                            <SourceBadge source={shipment.source} />
                            <TierBadge tier={shipment.customerTier} />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#616061]">
                            {shipment.customerName} · {shipment.origin} to{" "}
                            {shipment.destination}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${stageMeta.badgeClass}`}
                        >
                          {stageMeta.label}
                        </Badge>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ebf2] pt-2 text-xs">
                        <span className="text-[#616061]">
                          {costExposure.label}:{" "}
                          <span
                            className={
                              costExposure.isPenalty
                                ? "font-semibold text-[#831843]"
                                : "font-medium text-[#1d1c1d]"
                            }
                          >
                            {costExposure.value}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#4a154b]">
                          {stage === "ready"
                            ? "Run AI in case"
                            : "Open case"}
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-[#e5dfe8] bg-[#f7f4f8] shadow-none">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Layers
                  className="h-4 w-4 text-[#4a154b]"
                  aria-hidden="true"
                />
                <CardTitle className="text-sm font-semibold text-[#1d1c1d]">
                  Three human checkpoints
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-[#616061]">
                AI investigates via visible MCP tools while all monetary
                calculations run in server code.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs text-[#1d1c1d]">
              <div className="rounded-xl border border-[#e5dfe8] bg-white px-3 py-2">
                <span className="font-semibold text-[#4a154b]">1. Facts</span>
                <span className="text-[#616061]">
                  {" "}
                  — Verify shipment details and route quotes before analysis.
                </span>
              </div>
              <div className="rounded-xl border border-[#e5dfe8] bg-white px-3 py-2">
                <span className="font-semibold text-[#4a154b]">2. Quote</span>
                <span className="text-[#616061]">
                  {" "}
                  — Carrier booking remains locked until explicit approval.
                </span>
              </div>
              <div className="rounded-xl border border-[#e5dfe8] bg-white px-3 py-2">
                <span className="font-semibold text-[#4a154b]">
                  3. Outcome
                </span>
                <span className="text-[#616061]">
                  {" "}
                  — Verify the decision or mock receipt and close the case separately from
                  transit status.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-[#e5dfe8] bg-white shadow-none">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <History
                  className="h-4 w-4 text-[#4a154b]"
                  aria-hidden="true"
                />
                <CardTitle className="text-sm font-semibold text-[#1d1c1d]">
                  Recent outcomes
                </CardTitle>
              </div>
              <Link
                href="/history"
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#4a154b] hover:bg-[#f9f0ff]"
              >
                History
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent>
              {recentOutcomes.length === 0 ? (
                <p className="text-xs text-[#616061]">
                  No closed or archived outcomes yet. Completed recovery decisions
                  and booking records appear in{" "}
                  <Link
                    href="/history"
                    className="font-medium text-[#4a154b] underline-offset-2 hover:underline"
                  >
                    History
                  </Link>
                  .
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recentOutcomes.map(({ shipment, stage }) => (
                    <Link
                      key={shipment.id}
                      href={`/cases/${encodeURIComponent(shipment.id)}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e5dfe8] px-3 py-2 text-xs transition-colors hover:bg-[#f7f4f8]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1d1c1d]">
                          {shipment.reference} · {shipment.customerName}
                        </p>
                        <p className="truncate text-[#616061]">
                          {STAGE_META[stage].label} · Transport:{" "}
                          {TRANSPORT_STATUS_LABEL[shipment.status]}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#616061]">
                        {formatDateTime(shipment.updatedAt)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
