"use client";
import { Input } from "@/components/ui/input";

import { MobileShipmentList } from "./MobileShipmentList";
import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import {
  EXAMPLE_SHIPMENT_OPTIONS,
  computeHoldPenaltyCents,
  formatCentsExact,
  formatDateTime,
  formatDay,
  formatDaysDelta,
  type ExampleShipmentId,
} from "@/frontend/format";
import { createShipment, fetchShipments } from "@/frontend/saas-api";
import type { ShipmentView } from "@/lib/saas-contracts";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import {
  ShipmentStatusBadge,
  SourceBadge,
  TierBadge,
} from "@/components/workspace/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function ShipmentsListView() {
  const { data, isDemo, isViewer, canMutate, reload } = useWorkspace();

  const [shipments, setShipments] = React.useState<ShipmentView[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("active");
  const [tierFilter, setTierFilter] = React.useState<string>("all");
  const [sourceFilter, setSourceFilter] = React.useState<string>("all");

  const [sampleDialogOpen, setSampleDialogOpen] = React.useState(false);
  const [addingExampleId, setAddingExampleId] =
    React.useState<ExampleShipmentId | null>(null);
  const [sampleError, setSampleError] = React.useState<string | null>(null);

  const loadShipments = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShipments(signal);
      if (signal?.aborted) return;
      setShipments(res.shipments);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error ? err.message : "Unable to load shipments.",
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchShipments(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setShipments(res.shipments);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Unable to load shipments.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  async function handleAddSample(exampleId: ExampleShipmentId) {
    if (!canMutate || addingExampleId) return;
    setAddingExampleId(exampleId);
    setSampleError(null);
    try {
      await createShipment({ exampleId });
      await Promise.all([loadShipments(), reload()]);
      setSampleDialogOpen(false);
    } catch (err) {
      setSampleError(
        err instanceof Error ? err.message : "Unable to add sample shipment.",
      );
    } finally {
      setAddingExampleId(null);
    }
  }

  const list = React.useMemo(
    () => data?.shipments ?? shipments ?? [],
    [data?.shipments, shipments],
  );
  const timeZone = data?.settings.timezone;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((s) => {
      if (statusFilter === "active" && s.status === "archived") return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "active" &&
        s.status !== statusFilter
      ) {
        return false;
      }
      if (tierFilter !== "all" && s.customerTier !== tierFilter) return false;
      if (sourceFilter !== "all" && s.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        s.reference.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.origin.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [list, query, statusFilter, tierFilter, sourceFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#efebef] pb-5">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            Shipments
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            {isDemo
              ? "Six seeded example scenarios available to inspect and run in the console."
              : "Manage private shipment recovery cases, candidate routes, and SLA exposure."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canMutate && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSampleError(null);
                  setSampleDialogOpen(true);
                }}
                className="h-10 rounded-full border-[#d8d0d9] bg-white px-4 text-[14px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Add sample shipment
              </Button>
              <Link
                href="/shipments/new"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4a154b] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#4a154b]"
              >
                <Plus className="size-4" aria-hidden="true" />
                New shipment
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Demo mode banner */}
      {isDemo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#bba7bc]/40 bg-[#f4ede4] p-4 sm:px-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-[#696969]"
              aria-hidden="true"
            />
            <p className="text-[14px] text-[#696969]">
              <strong className="font-semibold text-[#1d1d1d]">
                Demo mode:
              </strong>{" "}
              Seeded examples are read-only. Sign in to create, edit, or archive
              private workspace shipments.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-full bg-[#4a154b] px-4 text-[13px] font-semibold text-white hover:bg-black"
          >
            Sign in
          </Link>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="relative">
          <label htmlFor="shipments-search" className="sr-only">
            Search shipments
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#696969]"
            aria-hidden="true"
          />
          <Input
            id="shipments-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference, customer, origin, destination…"
            className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white pr-3.5 pl-10 text-[14px] text-[#1d1d1d] placeholder:text-[#999] focus:border-[#1d1d1d] focus:outline-none"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger
            aria-label="Filter by status"
            className="h-10 w-full rounded-[12px] border-[#d8d0d9] bg-white text-[14px] text-[#1d1d1d]"
          >
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e6e6e6]">
            <SelectItem value="active">Active (non-archived)</SelectItem>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="at_risk">At risk</SelectItem>
            <SelectItem value="on_time">On time</SelectItem>
            <SelectItem value="booked">Booked (sim)</SelectItem>
            <SelectItem value="escalated">Escalated</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>

        <Select value={tierFilter} onValueChange={setTierFilter}>
          <SelectTrigger
            aria-label="Filter by customer tier"
            className="h-10 w-full rounded-[12px] border-[#d8d0d9] bg-white text-[14px] text-[#1d1d1d]"
          >
            <SelectValue placeholder="Tier" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e6e6e6]">
            <SelectItem value="all">All tiers</SelectItem>
            <SelectItem value="priority">Priority tier</SelectItem>
            <SelectItem value="standard">Standard tier</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger
            aria-label="Filter by record source"
            className="h-10 w-full rounded-[12px] border-[#d8d0d9] bg-white text-[14px] text-[#1d1d1d]"
          >
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e6e6e6]">
            <SelectItem value="all">All sources</SelectItem>
            <SelectItem value="workspace">Private records</SelectItem>
            <SelectItem value="example">Seeded examples</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Loading / Error / Empty / Table */}
      {loading && list.length === 0 ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading shipments…
        </div>
      ) : error && list.length === 0 ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadShipments()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#f7f3f8] p-6 sm:p-8">
          <div className="max-w-[560px] space-y-3">
            <Package className="size-6 text-[#4a154b]" aria-hidden="true" />
            <h2 className="font-sora text-[20px] text-[#1d1d1d]">
              No shipments in your workspace yet
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#696969]">
              Create a shipment with your lane, SLA penalty, budget cap, and
              candidate carrier quotes, or copy a sample scenario to try
              recovery analysis.
            </p>
            {canMutate && (
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/shipments/new"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4a154b] px-5 text-[14px] font-semibold text-white hover:bg-[#4a154b]"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Create shipment
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSampleDialogOpen(true)}
                  className="h-10 rounded-full border-[#d8d0d9] bg-white px-4 text-[14px] font-medium text-[#1d1d1d]"
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  Add sample shipment
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-6 text-center">
          <p className="text-[14px] font-medium text-[#1d1d1d]">
            No shipments match your current search or filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
              setTierFilter("all");
              setSourceFilter("all");
            }}
            className="mt-2 text-[13px] font-semibold text-[#1d1d1d] underline underline-offset-4"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[16px] border border-[#e6e6e6] bg-white">
          <MobileShipmentList shipments={filtered} canAnalyze={!isViewer} />
          <div className="hidden overflow-x-auto md:block">
            <Table className="min-w-[880px]">
              <TableHeader>
                <TableRow className="border-b border-[#efebef] bg-[#fcfafc] hover:bg-[#fcfafc]">
                  <TableHead className="px-5 py-3 text-[12px] font-semibold text-[#696969]">
                    Reference &amp; Customer
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Lane
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Status
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    ETA / Deadline
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                    Hold Exposure
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                    Budget Cap
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Updated
                  </TableHead>
                  <TableHead className="px-5 py-3 text-right text-[12px] font-semibold text-[#696969]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((shipment) => {
                  const lateDays = Math.max(
                    0,
                    shipment.currentEtaDays - shipment.deadlineDays,
                  );
                  const holdCents = computeHoldPenaltyCents(
                    shipment.currentEtaDays,
                    shipment.deadlineDays,
                    shipment.penaltyPerDayCents,
                  );

                  return (
                    <TableRow
                      key={shipment.id}
                      className="border-b border-[#efebef] last:border-b-0 hover:bg-[#fcfafc]"
                    >
                      <TableCell className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/shipments/${encodeURIComponent(shipment.id)}`}
                            className="font-mono text-[13px] font-semibold text-[#1d1d1d] hover:underline"
                          >
                            {shipment.reference}
                          </Link>
                          <TierBadge tier={shipment.customerTier} />
                          <SourceBadge source={shipment.source} />
                        </div>
                        <div className="mt-0.5 text-[13px] text-[#696969]">
                          {shipment.customerName}
                        </div>
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-[13px] text-[#1d1d1d]">
                        {shipment.origin} → {shipment.destination}
                      </TableCell>

                      <TableCell className="px-4 py-3.5">
                        <ShipmentStatusBadge status={shipment.status} />
                      </TableCell>

                      <TableCell className="px-4 py-3.5">
                        <div className="text-[13px] font-medium text-[#1d1d1d]">
                          {formatDay(shipment.currentEtaDays)} /{" "}
                          {formatDay(shipment.deadlineDays)}
                        </div>
                        <div
                          className={`text-[12px] ${
                            lateDays > 0 ? "text-[#a93210]" : "text-[#4a154b]"
                          }`}
                        >
                          {formatDaysDelta(lateDays)}
                        </div>
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-right font-mono text-[13px] font-semibold text-[#1d1d1d] tabular-nums">
                        {formatCentsExact(holdCents)}
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-right font-mono text-[13px] text-[#454245] tabular-nums">
                        {formatCentsExact(shipment.budgetCapCents)}
                      </TableCell>

                      <TableCell className="px-4 py-3.5 text-[12px] text-[#696969]">
                        {formatDateTime(shipment.updatedAt, timeZone)}
                      </TableCell>

                      <TableCell className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/shipments/${encodeURIComponent(shipment.id)}`}
                            className="inline-flex h-8 items-center rounded-full border border-[#e6e6e6] bg-white px-3 text-[12px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
                          >
                            Open
                          </Link>
                          {!isViewer && shipment.status !== "archived" && (
                            <Link
                              href={`/console?scenario=${encodeURIComponent(shipment.id)}`}
                              className="inline-flex h-8 items-center rounded-full bg-[#4a154b] px-3 text-[12px] font-semibold text-white hover:bg-black"
                            >
                              Analyze
                            </Link>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Add Sample Shipment Dialog */}
      <Dialog open={sampleDialogOpen} onOpenChange={setSampleDialogOpen}>
        <DialogContent className="sm:max-w-[540px] rounded-[16px] border-[#e6e6e6] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-sora text-[20px] text-[#1d1d1d]">
              Add sample shipment to workspace
            </DialogTitle>
            <DialogDescription className="text-[14px] text-[#696969]">
              Select one of the six reference scenarios to copy into your
              private workspace.
            </DialogDescription>
          </DialogHeader>
          {sampleError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#cc4117]/40 bg-[#fff1ec] px-4 py-2.5 text-[13px] text-[#a93210]"
            >
              {sampleError}
            </div>
          )}
          <div className="space-y-2.5 pt-1">
            {EXAMPLE_SHIPMENT_OPTIONS.map((example) => {
              const busy = addingExampleId === example.id;
              return (
                <button
                  key={example.id}
                  type="button"
                  disabled={addingExampleId !== null}
                  onClick={() => void handleAddSample(example.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e6e6e6] bg-[#fcfafc] px-4 py-3 text-left transition-colors hover:border-[#1d1d1d] hover:bg-white disabled:opacity-60"
                >
                  <div>
                    <div className="text-[14px] font-semibold text-[#1d1d1d]">
                      {example.label}
                    </div>
                    <div className="text-[13px] text-[#696969]">
                      {example.summary}
                    </div>
                  </div>
                  {busy ? (
                    <Loader2
                      className="size-4 shrink-0 animate-spin text-[#1d1d1d]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus
                      className="size-4 shrink-0 text-[#696969]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
