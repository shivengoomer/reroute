"use client";

import { toast } from "sonner";
import { useMemo, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { practiceCaseFor, practiceCases } from "@/data/practice-cases";
import { fetchJson } from "@/frontend/saas-api";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import {
  AlertTriangle,
  ArrowRight,
  CircleCheckBig,
  ClipboardCheck,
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
    label: "Ready to compare",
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
  ready: "Ready to compare",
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
  const [practiceOnly, setPracticeOnly] = useState(false);
  const [addingPractice, setAddingPractice] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [practiceStatus, setPracticeStatus] = useState<string | null>(null);

  async function addPracticeCases() {
    if (addingPractice) return;
    if (practiceStatus) {
      setSearch("");
      setStageFilter("all");
      setPracticeOnly(true);
      return;
    }
    setAddingPractice(true);
    setPracticeError(null);
    try {
      const result = await fetchJson(
        "/api/shipments/practice",
        { method: "POST" },
        z.object({ cases: z.array(z.object({ id: z.string() })) }),
      );
      await reload();
      setSearch("");
      setPracticeOnly(true);
      setStageFilter("all");
      setPracticeStatus(`${result.cases.length} practice cases are ready to open.`);
      toast.success("Practice cases are ready to open.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not add practice cases. Try again.";
      setPracticeError(message);
      toast.error(message);
    } finally {
      setAddingPractice(false);
    }
  }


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
      if (practiceOnly && !practiceCaseFor(shipment.id)) return false;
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
  }, [casesWithStage, practiceOnly, search, stageFilter]);

  const caseColumns = useMemo<ColumnDef<CaseRow>[]>(
    () => [
      {
        id: "reference",
        accessorFn: (row) => `${row.shipment.reference} ${row.shipment.customerName}`,
        header: "Case / customer",
        enableHiding: false,
        cell: ({ row }) => {
          const { shipment } = row.original;
          const caseHref = `/cases/${encodeURIComponent(shipment.id)}`;
          return (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={caseHref}
                  className="font-mono font-semibold text-[#111111] underline-offset-2 hover:underline"
                >
                  {shipment.reference}
                </Link>
                <SourceBadge source={practiceCaseFor(shipment.id) ? "practice" : shipment.source} />
                <TierBadge tier={shipment.customerTier} />
              </div>
              <div className="text-xs text-[#555555]">{shipment.customerName}</div>
            </div>
          );
        },
      },
      {
        id: "lane",
        accessorFn: (row) => `${row.shipment.origin} ${row.shipment.destination}`,
        header: "Lane",
        cell: ({ row }) => (
          <span className="text-sm text-[#111111]">
            {row.original.shipment.origin}{" "}
            <span className="mx-1 text-[#555555]">→</span>
            {row.original.shipment.destination}
          </span>
        ),
      },
      {
        id: "stage",
        accessorFn: (row) => STAGE_META[row.stage].label,
        header: "Next step",
        enableHiding: false,
        cell: ({ row }) => {
          const { shipment, stage } = row.original;
          const stageMeta = STAGE_META[stage];
          return (
            <div className="space-y-1">
              <Badge
                variant="outline"
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${stageMeta.badgeClass}`}
              >
                {stageMeta.label}
              </Badge>
              <div className="text-xs text-[#555555]">
                Transport: {TRANSPORT_STATUS_LABEL[shipment.status]}
              </div>
            </div>
          );
        },
      },
      {
        id: "eta",
        accessorFn: (row) => row.shipment.currentEtaDays,
        header: "Deadline / ETA",
        cell: ({ row }) => {
          const { shipment } = row.original;
          const delayDays = Math.max(
            0,
            shipment.currentEtaDays - shipment.deadlineDays,
          );
          return (
            <div className="text-xs text-[#111111]">
              <div>
                Deadline {shipment.deadlineDays}d · ETA {shipment.currentEtaDays}d
              </div>
              {delayDays > 0 ? (
                <div className="mt-0.5 font-medium text-[#9F1D22]">
                  +{delayDays}d past deadline
                </div>
              ) : (
                <div className="mt-0.5 text-[#555555]">Within deadline</div>
              )}
            </div>
          );
        },
      },
      {
        id: "budget",
        accessorFn: (row) => row.shipment.budgetCapCents,
        header: "Budget",
        cell: ({ row }) => {
          const { shipment } = row.original;
          return (
            <div className="text-xs text-[#111111]">
              <div className="font-mono font-medium">
                {formatCentsExact(shipment.budgetCapCents)}
              </div>
              <div className="mt-0.5 font-mono text-[#555555]">
                {formatCentsExact(shipment.penaltyPerDayCents)}/day penalty
              </div>
            </div>
          );
        },
      },
      {
        id: "action",
        header: "Actions",
        enableHiding: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Link
              href={`/cases/${encodeURIComponent(row.original.shipment.id)}`}
              className="clay-pill-light inline-flex h-8 items-center justify-center gap-1 px-3.5 text-xs font-medium"
            >
              {row.original.stage === "closed" || row.original.stage === "archived" ? "View case" : STAGE_META[row.original.stage].label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ),
      },
    ],
    [],
  );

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
  const statTiles = [
    { filter: "open" as StageFilter, label: "Open cases", value: filterCounts.open, icon: FolderOpen, tone: "bg-[#eef6f3] text-[#256257]" },
    { filter: "needs_input" as StageFilter, label: "Needs input", value: filterCounts.needs_input, icon: AlertTriangle, tone: "bg-[#fdf4e3] text-[#8a5200]" },
    { filter: "awaiting_approval" as StageFilter, label: "Awaiting approval", value: filterCounts.awaiting_approval, icon: ClipboardCheck, tone: "bg-[#fdf2f8] text-[#831843]" },
    { filter: "closed" as StageFilter, label: "Closed", value: filterCounts.closed, icon: CircleCheckBig, tone: "bg-[#f2f0ea] text-[#555555]" },
  ];
  const clearFilters = () => {
    setSearch("");
    setStageFilter("all");
  };

  return (
    <div className="fade-up space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E5E2DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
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
            Find a shipment by reference, customer or route. Use the stage filter to see which cases need verification, approval or follow-up.
          </p>
        </div>

        {canMutate ? (
          <Link
            href="/intake"
            className="hidden h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-medium text-white transition-colors hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 sm:inline-flex"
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

      {casesWithStage.length > 0 && (
        <section aria-label="Case summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {statTiles.map(({ filter, label, value, icon: Icon, tone }) => {
            const active = stageFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => setStageFilter(filter)}
                className={`group flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-16px_rgba(17,17,17,0.35)] ${active ? "border-[#111111]/30 ring-1 ring-[#111111]/10" : "border-[#E5E2DC]"}`}
              >
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-[#7a746a]">{label}</span>
                  <span className="mt-0.5 block text-2xl font-semibold tabular-nums tracking-tight text-[#111111]">{value}</span>
                </span>
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${tone}`}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </section>
      )}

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
          <div className="hidden md:block">
            <DataTable
              columns={caseColumns}
              data={filteredCases}
              getRowId={(row) => row.shipment.id}
              label="Case list"
            />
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
                          <SourceBadge source={practiceCaseFor(shipment.id) ? "practice" : shipment.source} />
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
      {canMutate && (
        <Card className="border-[#e5e0d7] bg-[#faf8f4] shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-xl space-y-1">
              <h2 className="text-sm font-semibold">Practice with sample shipments</h2>
              <p className="text-sm text-muted-foreground">
                Work through {practiceCases.length} prepared shipments. Verify the facts, compare quotes, and decide whether to hold, reroute, or escalate.
              </p>
              {practiceStatus && <p className="text-sm font-medium" role="status">{practiceStatus}</p>}
              {practiceOnly && (
                <button type="button" className="mt-1 text-sm font-medium text-[#006772] underline underline-offset-2" onClick={() => setPracticeOnly(false)}>
                  Show all shipments
                </button>
              )}
              {practiceError && <p className="text-sm text-destructive" role="alert">{practiceError}</p>}
            </div>
            <Button type="button" variant="outline" className="min-h-11 whitespace-nowrap" disabled={addingPractice} onClick={() => void addPracticeCases()}>
              {addingPractice ? "Adding practice cases…" : practiceStatus ? "Show practice cases" : "Add practice cases"}
            </Button>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
