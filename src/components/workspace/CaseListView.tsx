"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Filter,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { formatCentsExact } from "@/frontend/format";
import { workflowStage } from "@/lib/workflow-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SourceBadge, TierBadge } from "./StatusBadge";
import { useWorkspace } from "./WorkspaceProvider";

type WorkspaceContextValue = ReturnType<typeof useWorkspace>;
type WorkspaceDataType = NonNullable<WorkspaceContextValue["data"]>;
type ShipmentItem = WorkspaceDataType["shipments"][number];
type RunItem = WorkspaceDataType["runs"][number];
type WorkflowStage = ReturnType<typeof workflowStage>;
type TransportStatus = ShipmentItem["status"];

const STAGE_FILTER_VALUES = [
  "open",
  "all",
  "verify_facts",
  "needs_input",
  "ready",
  "running",
  "review_decision",
  "awaiting_approval",
  "verify_outcome",
  "closed",
  "archived",
] as const;

type StageFilter = (typeof STAGE_FILTER_VALUES)[number];

function isStageFilter(value: string): value is StageFilter {
  return STAGE_FILTER_VALUES.some((candidate) => candidate === value);
}

const STAGE_META: Record<
  WorkflowStage,
  { label: string; badgeClass: string }
> = {
  verify_facts: {
    label: "Verify facts",
    badgeClass: "border-[#D8D4CC] bg-[#F0EDE8] text-[#111111]",
  },
  needs_input: {
    label: "Needs input",
    badgeClass: "border-[#f3d4a0] bg-[#fff8eb] text-[#8a5200]",
  },
  ready: {
    label: "Ready for AI",
    badgeClass: "border-[#d6e4f5] bg-[#f3f8ff] text-[#1d4e89]",
  },
  running: {
    label: "Analyzing",
    badgeClass: "border-[#D8D4CC] bg-[#F0EDE8] text-[#111111]",
  },
  review_decision: {
    label: "Review decision",
    badgeClass: "border-[#f3d4a0] bg-[#fff8eb] text-[#8a5200]",
  },
  awaiting_approval: {
    label: "Awaiting approval",
    badgeClass: "border-[#e6b8d2] bg-[#fdf2f8] text-[#831843]",
  },
  verify_outcome: {
    label: "Verify outcome",
    badgeClass: "border-[#cce3d4] bg-[#f2fbf5] text-[#146c38]",
  },
  closed: {
    label: "Closed",
    badgeClass: "border-[#dcd6df] bg-[#F7F5F2] text-[#4a484c]",
  },
  archived: {
    label: "Archived",
    badgeClass: "border-[#E5E2DC] bg-[#F7F5F2] text-[#555555]",
  },
};

const FILTER_LABELS: Record<StageFilter, string> = {
  open: "Open cases",
  all: "All stages",
  verify_facts: "Verify facts",
  needs_input: "Needs input",
  ready: "Ready for AI",
  running: "Analyzing",
  review_decision: "Review decision",
  awaiting_approval: "Awaiting approval",
  verify_outcome: "Verify outcome",
  closed: "Closed",
  archived: "Archived",
};

const TRANSPORT_STATUS_LABEL: Record<TransportStatus, string> = {
  at_risk: "At risk",
  on_time: "On time",
  booked: "Booked",
  escalated: "Escalated",
  archived: "Archived",
};

interface CaseRow {
  shipment: ShipmentItem;
  stage: WorkflowStage;
}

export function CaseListView() {
  const { data, loading, refreshing, error, isDemo, canMutate, reload } =
    useWorkspace();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("open");

  const casesWithStage = useMemo<CaseRow[]>(() => {
    if (!data) return [];
    const runById = new Map<string, RunItem>();
    for (const run of data.runs) {
      runById.set(run.id, run);
    }
    return data.shipments
      .map((shipment) => {
        const latestRun = shipment.latestRunId
          ? runById.get(shipment.latestRunId)
          : undefined;
        return {
          shipment,
          stage: workflowStage(shipment, latestRun),
        };
      })
      .sort(
        (a, b) =>
          Date.parse(b.shipment.updatedAt) - Date.parse(a.shipment.updatedAt),
      );
  }, [data]);

  const filterCounts = useMemo<Record<StageFilter, number>>(() => {
    const counts: Record<StageFilter, number> = {
      open: 0,
      all: casesWithStage.length,
      verify_facts: 0,
      needs_input: 0,
      ready: 0,
      running: 0,
      review_decision: 0,
      awaiting_approval: 0,
      verify_outcome: 0,
      closed: 0,
      archived: 0,
    };

    for (const item of casesWithStage) {
      counts[item.stage] += 1;
      if (item.stage !== "closed" && item.stage !== "archived") {
        counts.open += 1;
      }
    }
    return counts;
  }, [casesWithStage]);

  const filteredCases = useMemo(() => {
    const query = search.trim().toLowerCase();
    return casesWithStage.filter(({ shipment, stage }) => {
      if (stageFilter === "open") {
        if (stage === "closed" || stage === "archived") return false;
      } else if (stageFilter !== "all" && stage !== stageFilter) {
        return false;
      }

      if (!query) return true;
      return (
        shipment.reference.toLowerCase().includes(query) ||
        shipment.customerName.toLowerCase().includes(query) ||
        shipment.origin.toLowerCase().includes(query) ||
        shipment.destination.toLowerCase().includes(query)
      );
    });
  }, [casesWithStage, search, stageFilter]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44 rounded" />
            <Skeleton className="h-4 w-64 rounded" />
          </div>
          <Skeleton className="h-10 w-44 rounded-full" />
        </div>
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="rounded-2xl border-[#E5E2DC] bg-white shadow-none">
        <CardHeader>
          <div className="flex items-center gap-2 text-[#831843]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg font-semibold text-[#111111]">
              Unable to load recovery cases
            </CardTitle>
          </div>
          <p className="text-sm text-[#555555]">{error}</p>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            onClick={() => void reload()}
            className="rounded-full bg-[#111111] px-5 text-white hover:bg-[#000000]"
          >
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hiddenClosedCount = filterCounts.closed + filterCounts.archived;
  const clearFilters = () => {
    setSearch("");
    setStageFilter("all");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E5E2DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
              Recovery cases
            </h1>
            {isDemo ? (
              <Badge
                variant="outline"
                className="rounded-full border-[#D8D4CC] bg-[#F0EDE8] px-2.5 py-0.5 text-xs font-medium text-[#111111]"
              >
                Examples
              </Badge>
            ) : null}
            {refreshing ? (
              <Badge
                variant="outline"
                className="rounded-full border-[#E5E2DC] bg-[#F7F5F2] px-2.5 py-0.5 text-xs text-[#555555]"
              >
                Refreshing
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-[#555555]">
            Inspect each case to verify facts, run AI investigation, and track
            approval status.
          </p>
        </div>

        {canMutate ? (
          <Link
            href="/intake"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New recovery case
          </Link>
        ) : null}
      </div>

      {error && data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e6b8d2] bg-[#fdf2f8] px-4 py-3 text-sm text-[#831843]">
          <span>Could not refresh cases: {error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reload()}
            className="rounded-full border-[#e6b8d2] bg-white text-[#831843] hover:bg-[#F0EDE8]"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : null}

      <Card className="rounded-2xl border-[#E5E2DC] bg-white shadow-none">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, customer, origin, or destination"
                aria-label="Search recovery cases"
                className="h-10 rounded-[4px] border-[#dcd6df] bg-white pl-9 pr-9 text-sm text-[#111111] placeholder:text-[#555555] focus-visible:ring-[#111111]"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#555555] hover:bg-[#F7F5F2] hover:text-[#111111]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <Filter
                  className="h-4 w-4 text-[#555555]"
                  aria-hidden="true"
                />
                <Select
                  value={stageFilter}
                  onValueChange={(value) => {
                    if (typeof value === "string" && isStageFilter(value)) {
                      setStageFilter(value);
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter by workflow stage"
                    className="h-10 w-[220px] rounded-[4px] border-[#dcd6df] bg-white text-sm text-[#111111] focus:ring-[#111111]"
                  >
                    <SelectValue placeholder="Filter by stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGE_FILTER_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {FILTER_LABELS[value]} ({filterCounts[value]})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#555555]">
            <span>
              Showing {filteredCases.length} of {casesWithStage.length} cases
            </span>
            {stageFilter === "open" && hiddenClosedCount > 0 ? (
              <div className="flex items-center gap-2">
                <span>
                  {hiddenClosedCount} closed or archived hidden in Open view
                </span>
                <button
                  type="button"
                  onClick={() => setStageFilter("all")}
                  className="font-medium text-[#111111] underline-offset-2 hover:underline"
                >
                  Show all
                </button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {casesWithStage.length === 0 ? (
        <Card className="rounded-2xl border-[#E5E2DC] bg-white shadow-none">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0EDE8] text-[#111111]">
              <FolderOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#111111]">
                No recovery cases yet
              </h2>
              <p className="text-sm text-[#555555]">
                Create a recovery case to verify shipment facts and compare
                reroute quotes.
              </p>
            </div>
            {canMutate ? (
              <Link
                href="/intake"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-[#000000]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New recovery case
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : filteredCases.length === 0 ? (
        <Card className="rounded-2xl border-[#E5E2DC] bg-white shadow-none">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <h2 className="text-base font-semibold text-[#111111]">
              No matching recovery cases
            </h2>
            <p className="text-sm text-[#555555]">
              Adjust your search text or workflow stage filter to view cases.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={clearFilters}
              className="rounded-full border-[#D8D4CC] bg-[#F0EDE8] px-4 text-sm font-medium text-[#111111] hover:bg-[#E5E2DC]"
            >
              Clear filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E5E2DC] bg-white md:block">
            <Table>
              <TableHeader className="bg-[#F7F5F2]">
                <TableRow className="border-[#E5E2DC] hover:bg-[#F7F5F2]">
                  <TableHead className="text-xs font-semibold text-[#555555]">
                    Case / customer
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-[#555555]">
                    Lane
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-[#555555]">
                    Next step
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-[#555555]">
                    Deadline / ETA
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-[#555555]">
                    Budget
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold text-[#555555]">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCases.map(({ shipment, stage }) => {
                  const caseHref = `/cases/${encodeURIComponent(shipment.id)}`;
                  const stageMeta = STAGE_META[stage];
                  const delayDays = Math.max(
                    0,
                    shipment.currentEtaDays - shipment.deadlineDays,
                  );
                  return (
                    <TableRow
                      key={shipment.id}
                      className="border-[#f0ebf2] hover:bg-[#F7F5F2]/50"
                    >
                      <TableCell className="align-top">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={caseHref}
                              className="font-semibold text-[#111111] underline-offset-2 hover:underline"
                            >
                              {shipment.reference}
                            </Link>
                            <SourceBadge source={shipment.source} />
                            <TierBadge tier={shipment.customerTier} />
                          </div>
                          <div className="text-xs text-[#555555]">
                            {shipment.customerName}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-sm text-[#111111]">
                        <span>{shipment.origin}</span>
                        <span className="mx-1.5 text-[#555555]">to</span>
                        <span>{shipment.destination}</span>
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="space-y-1">
                          <Badge
                            variant="outline"
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${stageMeta.badgeClass}`}
                          >
                            {stageMeta.label}
                          </Badge>
                          <div className="text-[11px] text-[#555555]">
                            Transport: {TRANSPORT_STATUS_LABEL[shipment.status]}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-xs text-[#111111]">
                        <div>
                          Deadline {shipment.deadlineDays}d · ETA{" "}
                          {shipment.currentEtaDays}d
                        </div>
                        {delayDays > 0 ? (
                          <div className="mt-0.5 font-medium text-[#831843]">
                            +{delayDays}d past deadline
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[#555555]">
                            Within deadline
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="align-top text-xs text-[#111111]">
                        <div className="font-medium">
                          {formatCentsExact(shipment.budgetCapCents)}
                        </div>
                        <div className="mt-0.5 text-[#555555]">
                          {formatCentsExact(shipment.penaltyPerDayCents)}/day
                          penalty
                        </div>
                      </TableCell>
                      <TableCell className="text-right align-top">
                        <Link
                          href={caseHref}
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-[#D8D4CC] bg-[#F0EDE8] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#E5E2DC]"
                        >
                          Open case
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {filteredCases.map(({ shipment, stage }) => {
              const caseHref = `/cases/${encodeURIComponent(shipment.id)}`;
              const stageMeta = STAGE_META[stage];
              const delayDays = Math.max(
                0,
                shipment.currentEtaDays - shipment.deadlineDays,
              );
              return (
                <Card
                  key={shipment.id}
                  className="rounded-2xl border-[#E5E2DC] bg-white shadow-none"
                >
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={caseHref}
                            className="text-sm font-semibold text-[#111111] underline-offset-2 hover:underline"
                          >
                            {shipment.reference}
                          </Link>
                          <SourceBadge source={shipment.source} />
                          <TierBadge tier={shipment.customerTier} />
                        </div>
                        <p className="break-words text-xs text-[#555555]">
                          {shipment.customerName}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${stageMeta.badgeClass}`}
                        >
                          {stageMeta.label}
                        </Badge>
                        <span className="text-[11px] text-[#555555]">
                          Transport: {TRANSPORT_STATUS_LABEL[shipment.status]}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#F7F5F2] p-3 text-xs">
                      <div className="min-w-0">
                        <span className="text-[#555555]">Lane: </span>
                        <span className="break-words font-medium text-[#111111]">
                          {shipment.origin} to {shipment.destination}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#111111]">
                          Deadline {shipment.deadlineDays}d · ETA{" "}
                          {shipment.currentEtaDays}d
                          {delayDays > 0 ? (
                            <span className="ml-1.5 font-medium text-[#831843]">
                              (+{delayDays}d)
                            </span>
                          ) : null}
                        </span>
                        <span className="font-medium text-[#111111]">
                          Budget {formatCentsExact(shipment.budgetCapCents)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#555555]">
                        Penalty {formatCentsExact(shipment.penaltyPerDayCents)}
                        /day
                      </span>
                      <Link
                        href={caseHref}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-[#D8D4CC] bg-[#F0EDE8] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#E5E2DC]"
                      >
                        Open case
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
