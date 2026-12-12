'use client';

import { CaseWorkflowPanel } from "./CaseWorkflowPanel";
import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  Clock,
  Edit3,
  History,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import {
  computeHoldPenaltyCents,
  formatCentsExact,
  formatDateTime,
  formatDay,
  formatDaysDelta,
  formatMode,
} from '@/frontend/format';
import { ApiError, archiveShipment, fetchShipment } from '@/frontend/saas-api';
import type { ShipmentView } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import {
  ShipmentStatusBadge,
  SourceBadge,
  TierBadge,
} from '@/components/workspace/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function ShipmentDetailView({ shipmentId, embedded = false }: { shipmentId: string; embedded?: boolean }) {
  const { data, isViewer, canMutate, reload } = useWorkspace();
  const [shipment, setShipment] = React.useState<ShipmentView | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const [archiving, setArchiving] = React.useState(false);
  const [archiveError, setArchiveError] = React.useState<string | null>(null);
  const [archiveConflict, setArchiveConflict] = React.useState(false);

  const loadDetail = React.useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchShipment(shipmentId, signal);
        if (signal?.aborted) return;
        setShipment(res);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load shipment case.',
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [shipmentId],
  );

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchShipment(shipmentId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setShipment(res);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load shipment case.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [shipmentId]);

  async function handleArchive() {
    if (!shipment || archiving) return;
    setArchiving(true);
    setArchiveError(null);
    setArchiveConflict(false);
    try {
      const updated = await archiveShipment(shipment.id, shipment.version);
      setShipment(updated);
      setArchiveOpen(false);
      await reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setArchiveConflict(true);
      }
      setArchiveError(
        err instanceof Error ? err.message : 'Unable to archive shipment.',
      );
    } finally {
      setArchiving(false);
    }
  }

  if (loading && !shipment) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
        Loading shipment case…
      </div>
    );
  }

  if (error && !shipment) {
    return (
      <div className="space-y-4">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to shipments
        </Link>
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadDetail()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!shipment) return null;

  const lateDays = Math.max(0, shipment.currentEtaDays - shipment.deadlineDays);
  const holdPenaltyCents = Math.min(shipment.penaltyCapCents ?? Infinity, computeHoldPenaltyCents(
    shipment.currentEtaDays,
    shipment.deadlineDays,
    shipment.penaltyPerDayCents,
  ));
  const isArchived = shipment.status === 'archived';
  const canEditOrArchive =
    canMutate && shipment.source === 'workspace' && !isArchived;
  const timeZone = data?.settings.timezone;

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Header */}
      {!embedded && <div className="space-y-3 border-b border-[#efebef] pb-5">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to shipments
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] font-semibold text-[#696969]">
                {shipment.reference}
              </span>
              <ShipmentStatusBadge status={shipment.status} />
              <TierBadge tier={shipment.customerTier} />
              <SourceBadge source={shipment.source} />
              <span className="rounded-[8px] border border-[#e6e6e6] bg-[#fcfafc] px-2 py-0.5 font-mono text-[11.5px] text-[#696969]">
                v{shipment.version}
              </span>
            </div>
            <h1 className="mt-2 font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
              {shipment.customerName}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-[#696969]">
              <span className="font-medium text-[#1d1d1d]">{shipment.origin}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
              <span className="font-medium text-[#1d1d1d]">
                {shipment.destination}
              </span>
              <span>· Updated {formatDateTime(shipment.updatedAt, timeZone)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isViewer && !isArchived && (
              <Link
                href={`/console?scenario=${encodeURIComponent(shipment.id)}`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111111] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#111111]"
              >
                <Terminal className="size-4" aria-hidden="true" />
                Analyze in console
              </Link>
            )}

            {canEditOrArchive && (
              <>
                <Link
                  href={`/shipments/${encodeURIComponent(shipment.id)}/edit`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d8d0d9] bg-white px-4 text-[14px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
                >
                  <Edit3 className="size-3.5" aria-hidden="true" />
                  Edit
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setArchiveError(null);
                    setArchiveConflict(false);
                    setArchiveOpen(true);
                  }}
                  className="h-10 rounded-full border-[#cc4117]/40 bg-white px-4 text-[14px] font-medium text-[#a93210] hover:bg-[#fff1ec]"
                >
                  <Archive className="size-3.5" aria-hidden="true" />
                  Archive
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      }
      {isArchived && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#F7F5F2] p-4 text-[14px] text-[#454245]"
        >
          This shipment is archived. Archived shipments cannot be edited or run in
          the Recovery Console.
        </div>
      )}

      {!embedded && <CaseWorkflowPanel shipmentId={shipmentId} onChanged={() => void loadDetail()} />}

      {/* SLA & Schedule Metrics */}
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">SLA deadline</dt>
          <dd className="mt-1.5 font-sora text-[18px] text-[#1d1d1d]">
            {formatDay(shipment.deadlineDays)}
          </dd>
        </div>

        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Current ETA</dt>
          <dd
            className={`mt-1.5 font-sora text-[18px] ${
              lateDays > 0 ? 'text-[#a93210]' : 'text-[#111111]'
            }`}
          >
            {formatDay(shipment.currentEtaDays)}
          </dd>
          <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-[#696969]">
            <Clock className="size-3" aria-hidden="true" />
            {formatDaysDelta(lateDays)}
          </span>
        </div>

        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Hold exposure</dt>
          <dd className="mt-1.5 font-sora text-[18px] text-[#1d1d1d]">
            {formatCentsExact(holdPenaltyCents)}
          </dd>
        </div>

        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Daily penalty</dt>
          <dd className="mt-1.5 font-sora text-[18px] text-[#1d1d1d]">
            {formatCentsExact(shipment.penaltyPerDayCents)}/d
          </dd>
        </div>

        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Budget cap</dt>
          <dd className="mt-1.5 font-sora text-[18px] text-[#1d1d1d]">
            {formatCentsExact(shipment.budgetCapCents)}
          </dd>
        </div>

        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Cargo value</dt>
          <dd className="mt-1.5 font-sora text-[18px] text-[#1d1d1d]">
            {formatCentsExact(shipment.cargoValueCents)}
          </dd>
        </div>
      </dl>

      {/* Disruption & Untrusted Carrier Note */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1d1d1d]">
            <AlertCircle className="size-4 text-[#bba7bc]" aria-hidden="true" />
            Disruption summary
          </div>
          <p className="mt-2.5 text-[14px] leading-[1.6] text-[#454245]">
            {shipment.disruptionSummary}
          </p>
        </section>

        <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1d1d1d]">
              <ShieldAlert className="size-4 text-[#111111]" aria-hidden="true" />
              Carrier note
            </div>
            <Badge
              variant="outline"
              className="rounded-[8px] border-[#bba7bc]/45 bg-[#f4ede4] text-[11px] font-semibold text-[#696969]"
            >
              Untrusted external data
            </Badge>
          </div>
          <p className="mt-2.5 whitespace-pre-wrap font-mono text-[13px] leading-[1.6] text-[#454245]">
            {shipment.carrierNote.trim().length > 0
              ? shipment.carrierNote
              : 'No carrier note attached.'}
          </p>
        </section>
      </div>

      {/* Latest Run Link */}
      {shipment.latestRunId && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#f7f3f8] px-5 py-4">
          <div className="flex items-center gap-2.5 text-[14px] text-[#1d1d1d]">
            <History className="size-4 text-[#111111]" aria-hidden="true" />
            <span>
              Latest analysis run:{' '}
              <code className="font-mono font-semibold">
                {shipment.latestRunId}
              </code>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/runs/${encodeURIComponent(shipment.latestRunId)}`}
              className="inline-flex h-9 items-center rounded-full border border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#fcfafc]"
            >
              View run detail
            </Link>
            <Link
              href={`/cases/${encodeURIComponent(shipment.id)}?run=${encodeURIComponent(shipment.latestRunId)}`}
              className="inline-flex h-9 items-center rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white hover:bg-black"
            >
              Review investigation
            </Link>
          </div>
        </section>
      )}

      {/* Candidate Alternate Routes Table */}
      <section className="overflow-hidden rounded-[16px] border border-[#e6e6e6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efebef] px-5 py-4">
          <div>
            <h2 className="font-sora text-[17px] text-[#1d1d1d]">
              Candidate alternate routes ({shipment.routes.length})
            </h2>
            <p className="text-[13px] text-[#696969]">
              Budget cap {formatCentsExact(shipment.budgetCapCents)} (inclusive).
              Final decision is computed by policy on the server.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="border-b border-[#efebef] bg-[#fcfafc] hover:bg-[#fcfafc]">
                <TableHead className="px-5 py-3 text-[12px] font-semibold text-[#696969]">
                  Route ID
                </TableHead>
                <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                  Carrier
                </TableHead>
                <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                  Mode
                </TableHead>
                <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                  ETA
                </TableHead>
                <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                  Booking Quote
                </TableHead>
                <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                  Est. SLA Penalty
                </TableHead>
                <TableHead className="px-5 py-3 text-right text-[12px] font-semibold text-[#696969]">
                  Budget Fit
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shipment.routes.map((route) => {
                const withinBudget = route.priceCents <= shipment.budgetCapCents;
                const estPenaltyCents = Math.min(shipment.penaltyCapCents ?? Infinity, computeHoldPenaltyCents(
                  route.etaDays,
                  shipment.deadlineDays,
                  shipment.penaltyPerDayCents,
                ));
                return (
                  <TableRow
                    key={route.id}
                    className="border-b border-[#efebef] last:border-b-0 hover:bg-[#fcfafc]"
                  >
                    <TableCell className="px-5 py-3.5 font-mono text-[13px] font-semibold text-[#1d1d1d]">
                      {route.id}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-[14px] text-[#1d1d1d]">
                      {route.carrier}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-[14px] text-[#454245]">
                      {formatMode(route.mode)}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-[14px] font-medium text-[#1d1d1d]">
                      {formatDay(route.etaDays)}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-right font-mono text-[13px] font-semibold text-[#1d1d1d] tabular-nums">
                      {formatCentsExact(route.priceCents)}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-right font-mono text-[13px] text-[#454245] tabular-nums">
                      {formatCentsExact(estPenaltyCents)}
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right">
                      {withinBudget ? (
                        <Badge
                          variant="outline"
                          className="rounded-[8px] border-[#111111]/35 bg-[#F0EDE8] text-[12px] font-semibold text-[#111111]"
                        >
                          Within cap
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="rounded-[8px] border-[#cc4117]/35 bg-[#fff1ec] text-[12px] font-semibold text-[#a93210]"
                        >
                          Over cap
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Archive Confirmation Dialog */}
      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-[16px] border-[#e6e6e6] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-sora text-[20px] text-[#1d1d1d]">
              Archive shipment {shipment.reference}?
            </DialogTitle>
            <DialogDescription className="text-[14px] leading-[1.55] text-[#696969]">
              Archived shipments remain visible in history and filtered views, but
              cannot be edited or analyzed in the Recovery Console.
            </DialogDescription>
          </DialogHeader>

          {archiveConflict && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#bba7bc]/45 bg-[#f4ede4] p-3 text-[13px] text-[#696969]"
            >
              <span>
                <AlertTriangle className="mr-1.5 inline size-3.5" aria-hidden="true" />
                Version conflict: reload the latest shipment first.
              </span>
              <button
                type="button"
                onClick={() => {
                  setArchiveOpen(false);
                  void loadDetail();
                }}
                className="font-semibold text-[#1d1d1d] underline"
              >
                Reload
              </button>
            </div>
          )}

          {archiveError && !archiveConflict && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#cc4117]/40 bg-[#fff1ec] p-3 text-[13px] text-[#a93210]"
            >
              {archiveError}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiveOpen(false)}
              className="h-10 rounded-full border-[#d8d0d9] px-5 text-[14px]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={archiving}
              onClick={() => void handleArchive()}
              className="h-10 rounded-full bg-[#a93210] px-5 text-[14px] font-semibold text-white hover:bg-[#700920]"
            >
              {archiving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Archiving…
                </>
              ) : (
                'Archive shipment'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
