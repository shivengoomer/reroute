'use client';
import { Textarea } from "@/components/ui/textarea";

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  formatCentsExact,
  formatDateTime,
  formatDay,
  formatDecisionLabel,
  formatDurationMs,
} from '@/frontend/format';
import { fetchRunDetail, rejectRunProposal } from '@/frontend/saas-api';
import type { RunDetail } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { DecisionBadge, RunStatusBadge } from '@/components/workspace/StatusBadge';
import { OptionsComparisonTable } from '@/components/workspace/OptionsComparisonTable';
import { ProposalCharts } from '@/components/workspace/ProposalCharts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function RunDetailView({ runId }: { runId: string }) {
  const { data, canMutate, isViewer, reload } = useWorkspace();

  const [run, setRun] = React.useState<RunDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState('');
  const [rejecting, setRejecting] = React.useState(false);
  const [rejectError, setRejectError] = React.useState<string | null>(null);

  const loadRun = React.useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchRunDetail(runId, signal);
        if (signal?.aborted) return;
        setRun(res);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load run detail.',
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [runId],
  );

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchRunDetail(runId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setRun(res);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load run detail.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [runId]);

  async function handleRejectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!run || rejecting) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setRejectError('Enter a brief rejection reason (at least 3 characters).');
      return;
    }
    setRejecting(true);
    setRejectError(null);
    try {
      await rejectRunProposal(run.id, trimmed);
      setRejectOpen(false);
      setRejectReason('');
      await Promise.all([loadRun(), reload()]);
    } catch (err) {
      setRejectError(
        err instanceof Error ? err.message : 'Unable to reject proposal.',
      );
    } finally {
      setRejecting(false);
    }
  }

  if (loading && !run) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
        Loading run detail…
      </div>
    );
  }

  if (error && !run) {
    return (
      <div className="space-y-4">
        <Link
          href="/runs"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to runs
        </Link>
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadRun()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!run) return null;

  const timeZone = data?.settings.timezone;
  const shipment = data?.shipments.find((s) => s.id === run.shipmentId);
  const canReject =
    canMutate && run.mode === 'live' && run.status === 'awaiting_approval';

  return (
    <div className="space-y-6">
      {data?.shipments.some(s=>s.id===run.shipmentId) && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-secondary/30 p-4"><p className="text-sm">Continue the case through fact checks, quote approval and human outcome verification.</p><Button asChild variant="outline"><Link href={`/cases/${encodeURIComponent(run.shipmentId)}`}>Open case checkpoints</Link></Button></div>}
      <div className="space-y-3 border-b border-[#efebef] pb-5">
        <Link
          href="/runs"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to runs
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] font-semibold text-[#696969]">
                {run.shipmentReference}
              </span>
              <RunStatusBadge status={run.status} />
              <DecisionBadge decision={run.decision} />
              <span className="rounded-[8px] border border-[#e6e6e6] bg-[#f7f3f8] px-2 py-0.5 text-[11.5px] font-medium text-[#1d1d1d]">
                {run.mode}
              </span>
            </div>
            <h1 className="mt-2 font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
              {run.title}
            </h1>
            <p className="mt-1 text-[14px] text-[#696969]">
              Run ID <code className="font-mono">{run.id}</code> · Created{' '}
              {formatDateTime(run.createdAt, timeZone)}
              {run.completedAt
                ? ` · Completed ${formatDateTime(run.completedAt, timeZone)}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/cases/${encodeURIComponent(run.shipmentId)}`}
              className="inline-flex h-10 items-center rounded-full border border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
            >
              View shipment
            </Link>

            {!isViewer && (
              <Link
                href={`/cases/${encodeURIComponent(run.shipmentId)}?run=${encodeURIComponent(run.id)}`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#151515] px-5 text-[14px] font-semibold text-white hover:bg-black"
              >
                <Terminal className="size-4" aria-hidden="true" />
                {canReject ? 'Review & approve in console' : 'Restore in console'}
              </Link>
            )}

            {canReject && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRejectError(null);
                  setRejectOpen(true);
                }}
                className="h-10 rounded-full border-[#cc4117]/40 bg-white px-4 text-[13px] font-medium text-[#a93210] hover:bg-[#fff1ec]"
              >
                <XCircle className="size-3.5" aria-hidden="true" />
                Reject proposal
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Telemetry Summary */}
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Duration</dt>
          <dd className="mt-1 font-sora text-[18px] text-[#1d1d1d]">
            {formatDurationMs(run.durationMs)}
          </dd>
        </div>
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Input tokens</dt>
          <dd className="mt-1 font-sora text-[18px] text-[#1d1d1d]">
            {run.inputTokens.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Output tokens</dt>
          <dd className="mt-1 font-sora text-[18px] text-[#1d1d1d]">
            {run.outputTokens.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dt className="text-[12px] font-medium text-[#696969]">Chosen route</dt>
          <dd className="mt-1 font-mono text-[16px] font-semibold text-[#1d1d1d]">
            {run.chosenRouteId ?? '—'}
          </dd>
        </div>
      </dl>

      {run.error && (
        <div
          role="alert"
          className="rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-4 text-[14px] text-[#a93210]"
        >
          <strong className="font-semibold">Run note / error:</strong> {run.error}
        </div>
      )}

      {run.booking && (
        <div
          role="status"
          className="rounded-[16px] border border-[#b7eef2] bg-[#eeffff] p-5 text-[#006772]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-sora text-[17px] text-[#1d1d1d]">
                Simulated booking confirmed
              </h2>
              <p className="mt-1 text-[14px]">
                Confirmation{' '}
                <code className="font-mono font-semibold">
                  {run.booking.bookingId}
                </code>{' '}
                · {run.booking.carrier} ({run.booking.routeId}) · Exact charge{' '}
                <span className="font-mono font-semibold">
                  {formatCentsExact(run.booking.costCents)}
                </span>{' '}
                · ETA {formatDay(run.booking.etaDays)}. Mock confirmation only.
              </p>
            </div>
          </div>
        </div>
      )}

      {run.proposal ? (
        <div className="space-y-6">
          {run.proposal.report.injectionFlagged && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-4 text-[14px] text-[#a93210]"
            >
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <strong className="font-semibold">
                  Prompt injection flagged in carrier note — ignored by policy.
                </strong>
              </div>
            </div>
          )}

          <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#efebef] pb-4">
              <div>
                <p className="text-[12px] font-semibold text-[#696969]">
                  {formatDecisionLabel(run.proposal.report.decision)}
                </p>
                <h2 className="mt-1 font-sora text-[22px] text-[#1d1d1d]">
                  Decision rationale &amp; evidence
                </h2>
              </div>
              <div className="rounded-[12px] border border-[#efebef] bg-[#fcfafc] px-4 py-2 text-right">
                <div className="text-[11.5px] text-[#696969]">
                  Net savings vs. baseline
                </div>
                <div className="font-sora text-[18px] text-[#1d1d1d]">
                  {formatCentsExact(run.proposal.savingsCents)}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-[14px] leading-[1.65] text-[#454245]">
                  {run.proposal.report.rationale}
                </p>
                <ul className="space-y-2">
                  {run.proposal.report.evidence.map((ev, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-[12px] border border-[#efebef] bg-[#fcfafc] px-3.5 py-2.5 text-[13px]"
                    >
                      <code className="shrink-0 rounded-md border border-[#e6e6e6] bg-white px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#1d1d1d]">
                        {ev.tool}
                      </code>
                      <span className="text-[#454245]">{ev.fact}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {run.proposal.report.customerNoticeDraft && (
                  <div className="rounded-[12px] border border-[#efebef] bg-[#f7f3f8] p-4">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1d1d1d]">
                      <FileText className="size-4 text-[#006772]" aria-hidden="true" />
                      Customer notice draft
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[13px] leading-[1.6] text-[#454245]">
                      {run.proposal.report.customerNoticeDraft}
                    </p>
                  </div>
                )}

                {run.proposal.report.risks.length > 0 && (
                  <div className="rounded-[12px] border border-[#bba7bc]/40 bg-[#f4ede4] p-4 text-[13px] text-[#696969]">
                    <div className="font-semibold text-[#1d1d1d]">Risks</div>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1">
                      {run.proposal.report.risks.map((risk, idx) => (
                        <li key={idx}>{risk}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>

          <OptionsComparisonTable
            baseline={run.proposal.baseline}
            options={run.proposal.options}
            report={run.proposal.report}
            budgetCapCents={run.proposal.budgetCapCents}
            booking={run.booking}
          />

          <ProposalCharts
            baseline={run.proposal.baseline}
            options={run.proposal.options}
            chosenRouteId={run.proposal.report.chosenRouteId}
            deadlineDay={shipment?.deadlineDays ?? run.proposal.baseline.etaDays}
            budgetCapCents={run.proposal.budgetCapCents}
          />
        </div>
      ) : (
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-6 text-[14px] text-[#696969]">
          No structured proposal was persisted for this run.
        </div>
      )}

      {/* Reject Dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-[480px] rounded-[16px] border-[#e6e6e6] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-sora text-[20px] text-[#1d1d1d]">
              Reject reroute proposal
            </DialogTitle>
            <DialogDescription className="text-[14px] text-[#696969]">
              Decline this live proposal without booking.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            {rejectError && (
              <div
                role="alert"
                className="rounded-[12px] border border-[#cc4117]/40 bg-[#fff1ec] p-3 text-[13px] text-[#a93210]"
              >
                {rejectError}
              </div>
            )}
            <div>
              <label
                htmlFor="run-reject-reason"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Rejection reason
              </label>
              <Textarea
                id="run-reject-reason"
                rows={3}
                required
                minLength={3}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-[12px] border border-[#d8d0d9] bg-white p-3 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectOpen(false)}
                className="h-10 rounded-full border-[#d8d0d9] px-5"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={rejecting}
                className="h-10 rounded-full bg-[#a93210] px-5 text-white hover:bg-[#700920]"
              >
                {rejecting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Rejecting…
                  </>
                ) : (
                  'Confirm rejection'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
