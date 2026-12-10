'use client';
import { Textarea } from "@/components/ui/textarea";

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { formatDateTime } from '@/frontend/format';
import { fetchRuns, rejectRunProposal } from '@/frontend/saas-api';
import type { RunSummary } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { DecisionBadge, RunStatusBadge } from '@/components/workspace/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function ApprovalsView() {
  const { data, isDemo, isViewer, canMutate, reload } = useWorkspace();

  const [runs, setRuns] = React.useState<RunSummary[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = React.useState<RunSummary | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [rejecting, setRejecting] = React.useState(false);
  const [rejectError, setRejectError] = React.useState<string | null>(null);

  const loadRuns = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRuns(signal);
      if (signal?.aborted) return;
      setRuns(res.runs);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error ? err.message : 'Unable to load approval queue.',
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchRuns(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setRuns(res.runs);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load approval queue.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  React.useEffect(() => {
    const refresh = () => { void loadRuns(); };
    window.addEventListener('reroute:workspace-changed', refresh);
    return () => window.removeEventListener('reroute:workspace-changed', refresh);
  }, [loadRuns]);

  async function handleRejectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectTarget || rejecting) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setRejectError('Enter a brief rejection reason (at least 3 characters).');
      return;
    }

    setRejecting(true);
    setRejectError(null);
    try {
      await rejectRunProposal(rejectTarget.id, trimmed);
      setRejectTarget(null);
      setRejectReason('');
      toast.success(`Proposal rejected for ${rejectTarget.shipmentReference}`);
      await Promise.all([loadRuns(), reload()]);
    } catch (err) {
      setRejectError(
        err instanceof Error ? err.message : 'Unable to reject proposal.',
      );
    } finally {
      setRejecting(false);
    }
  }

  // The queue fetch is newer than the workspace snapshot after navigation.
  const allRuns = runs ?? data?.runs ?? [];
  // Strictly live-mode runs awaiting approval; preview runs are NEVER approveable.
  const queue = allRuns.filter(
    (run) => run.mode === 'live' && run.status === 'awaiting_approval',
  );
  const timeZone = data?.settings.timezone;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#efebef] pb-5">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            Approvals Queue
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            Live reroute proposals awaiting explicit human review. Booking never
            runs automatically from this list.
          </p>
        </div>

        <Link
          href="/cases"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d8d0d9] bg-white px-4 text-[14px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
        >
          <Terminal className="size-4" aria-hidden="true" />
          Open recovery cases
        </Link>
      </div>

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
              <strong className="font-semibold text-[#1d1d1d]">Demo mode:</strong>{' '}
              Persistent approval queues require a signed-in workspace. You can
              still test single-session simulated approvals inside the Recovery
              Console.
            </p>
          </div>
          <Link
            href="/login?next=/approvals"
            className="inline-flex h-9 items-center rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white hover:bg-[#185A66]"
          >
            Sign in
          </Link>
        </div>
      )}

      {loading && !runs ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading approval queue…
        </div>
      ) : error && !runs ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadRuns()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : queue.length === 0 ? (
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-6 sm:p-8">
          <div className="max-w-[560px] space-y-3">
            <CheckCircle2 className="size-6 text-[#006772]" aria-hidden="true" />
            <h2 className="font-sora text-[20px] text-[#1d1d1d]">
              No pending live approvals
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#696969]">
              Only live agent runs that recommend a reroute enter this queue.
              Preview comparisons are never approveable.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/cases"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111111] px-5 text-[14px] font-semibold text-white hover:bg-[#185A66]"
              >
                <Terminal className="size-4" aria-hidden="true" />
                Open recovery cases
              </Link>
              <Link
                href="/history"
                className="inline-flex h-10 items-center rounded-full border border-[#d8d0d9] bg-white px-4 text-[14px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
              >
                View run history
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((run) => (
            <article
              key={run.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#e6e6e6] bg-white p-5 sm:p-6"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <ClipboardCheck
                    className="size-4 text-[#696969]"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[13px] font-semibold text-[#1d1d1d]">
                    {run.shipmentReference}
                  </span>
                  <RunStatusBadge status={run.status} />
                  <DecisionBadge decision={run.decision} />
                  {run.chosenRouteId && (
                    <span className="rounded-[8px] border border-[#e6e6e6] bg-[#f7f3f8] px-2 py-0.5 font-mono text-[12px] font-semibold text-[#1d1d1d]">
                      Lane {run.chosenRouteId}
                    </span>
                  )}
                </div>

                <h2 className="font-sora text-[18px] text-[#1d1d1d]">
                  {run.title}
                </h2>
                <p className="text-[13px] text-[#696969]">
                  Run <code className="font-mono">{run.id}</code> · Created{' '}
                  {formatDateTime(run.createdAt, timeZone)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/runs/${encodeURIComponent(run.id)}`}
                  className="inline-flex h-10 items-center rounded-full border border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
                >
                  Inspect run
                </Link>

                {!isViewer && (
                  <Link
                    href={`/cases/${encodeURIComponent(run.shipmentId)}?run=${encodeURIComponent(run.id)}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#111111]"
                  >
                    Open &amp; review
                  </Link>
                )}

                {canMutate && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setRejectTarget(run);
                      setRejectReason('');
                      setRejectError(null);
                    }}
                    className="h-10 rounded-full border-[#cc4117]/40 bg-white px-4 text-[13px] font-medium text-[#a93210] hover:bg-[#fff1ec]"
                  >
                    <XCircle className="size-3.5" aria-hidden="true" />
                    Reject
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Reject Proposal Dialog */}
      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-[16px] border-[#e6e6e6] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-sora text-[20px] text-[#1d1d1d]">
              Reject reroute proposal
            </DialogTitle>
            <DialogDescription className="text-[14px] leading-[1.55] text-[#696969]">
              Decline the pending reroute for{' '}
              <strong className="font-semibold text-[#1d1d1d]">
                {rejectTarget?.shipmentReference}
              </strong>{' '}
              without booking. This records an audit entry in workspace activity.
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
                htmlFor="reject-reason"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Rejection reason
              </label>
              <Textarea
                id="reject-reason"
                rows={3}
                required
                minLength={3}
                maxLength={500}
                placeholder="Customer requested holding current vessel or waiting for updated carrier slot."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-[12px] border border-[#d8d0d9] bg-white p-3 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
                className="h-10 rounded-full border-[#d8d0d9] px-5 text-[14px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={rejecting}
                className="h-10 rounded-full bg-[#a93210] px-5 text-[14px] font-semibold text-white hover:bg-[#700920]"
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
