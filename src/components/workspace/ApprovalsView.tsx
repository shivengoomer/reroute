'use client';

import { toast } from "sonner";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { formatCentsExact } from '@/frontend/format';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { formatDateTime, formatHumanProse } from '@/frontend/format';
import { fetchApprovalQueue } from '@/frontend/saas-api';
import type { RunSummary } from '@/lib/saas-contracts';
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { DecisionBadge, RunStatusBadge } from '@/components/workspace/StatusBadge';
import { Button } from '@/components/ui/button';

export function ApprovalsView() {
  const { data, isDemo, user } = useWorkspace();
  const canApprove = hasWorkspacePermission(user?.role, "approve");

  const [switchingRole, setSwitchingRole] = React.useState(false);
  const [switchError, setSwitchError] = React.useState<string | null>(null);
  async function switchToDemoManager() {
    setSwitchingRole(true);
    setSwitchError(null);
    try {
      const response = await fetch('/api/auth/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'manager' }),
      });
      if (!response.ok) throw new Error('Could not switch to the demo manager.');
      window.location.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not switch to the demo manager.';
      setSwitchError(message);
      toast.error(message);
      setSwitchingRole(false);
    }
  }

  const [runs, setRuns] = React.useState<RunSummary[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadRuns = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApprovalQueue(signal);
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
    void fetchApprovalQueue(controller.signal)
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
    const controller = new AbortController();
    const refresh = () => { void loadRuns(controller.signal); };
    window.addEventListener('reroute:workspace-changed', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('reroute:workspace-changed', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [loadRuns]);

  // The queue fetch is newer than the workspace snapshot after navigation.
  const allRuns = runs ?? data?.runs ?? [];
  // Strictly live-mode runs awaiting approval; preview runs are NEVER approveable.
  const queue = allRuns.filter(
    (run) => run.mode === 'live' && run.status === 'awaiting_approval',
  );
  const timeZone = data?.settings.timezone;

  return (
    <div className="fade-up space-y-4">
      <header className="flex items-start justify-between gap-3 border-b border-[#e6e4e1] pb-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,4vw,2.75rem)] leading-none text-[#22211f]">Approvals</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {canApprove ? "Review the exact quote before authorizing a simulated booking." : "Track submitted quotes and manager decisions."}
          </p>
        </div>
        <Button type="button" variant="outline" disabled={loading} aria-label="Refresh queue" onClick={() => void loadRuns()} className="min-h-10 shrink-0 px-3">
          <RefreshCw className={loading ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden="true" />
          <span className="hidden sm:inline">Refresh queue</span>
        </Button>
      </header>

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

      {user?.role === 'analyst' && user.workspaceId.startsWith('walkthrough-') && queue.length > 0 && (
        <div className="rounded-xl border bg-secondary p-4">
          <p className="mb-2 text-sm">Your analyst sent the proposal. Switch to the demo manager to review the exact quote.</p>
          <Button disabled={switchingRole} onClick={() => void switchToDemoManager()}>
            {switchingRole ? 'Switching roles…' : 'Continue as demo manager'}
          </Button>
          {switchError && <p role="alert" className="mt-2 text-sm text-destructive">{switchError}</p>}
        </div>
      )}

      {!loading && !error && queue.length > 0 && (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-[#22211f]">{queue.length} {queue.length === 1 ? "proposal" : "proposals"}</span>
          {" · "}{canApprove ? "Manager review" : "Tracking only"}
        </p>
      )}

      {loading && !runs ? (
        <div role="status" aria-label="Loading approval queue" className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : error ? (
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
              {canApprove ? "Nothing to approve" : "No submitted proposals"}
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#696969]">
              {canApprove
                ? "Proposals appear here when staff or analysts send a verified quote for review."
                : "From a verified case, choose Review with AI, then Send to manager to submit a reroute proposal."}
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
                View history
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((run, index) => (
            <article
              key={run.id}
              className="fade-up rounded-[18px] border border-[#e6e4e0] bg-white p-4 transition-all hover:border-[#d5d0c8] hover:shadow-[0_14px_30px_-22px_rgba(17,17,17,0.38)] sm:p-6"
              style={{ animationDelay: `${Math.min(index * 45, 180)}ms` }}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f3ef] px-2.5 py-1 font-mono text-[12px] font-semibold text-[#1d1d1d]">
                      <ClipboardCheck
                        className="size-3.5 text-[#696969]"
                        aria-hidden="true"
                      />
                      {run.shipmentReference}
                    </span>
                    {run.approvedAt
                      ? <span className="rounded-full bg-[#e9f3ee] px-2.5 py-1 text-xs font-medium text-[#245d4b]">Approved · Booking pending</span>
                      : <RunStatusBadge status={run.status} />}
                    <DecisionBadge decision={run.decision} />
                  </div>

                  <p className="hidden text-[12px] text-[#696969] sm:block">
                    Submitted {formatDateTime(run.submittedAt ?? run.createdAt, timeZone)}
                    {run.submittedBy ? ` · ${run.submittedBy}` : ""}
                  </p>
                </div>

                <div>
                  <h2 className="font-sora text-[18px] font-semibold tracking-tight text-[#111111]">
                    {run.title}
                  </h2>
                </div>

                {run.quoteSummary?.quote && (
                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#ece9e4] bg-[#faf8f4] p-3.5 sm:grid-cols-4 sm:gap-4">
                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7a746b]">
                        Exact quote
                      </dt>
                      <dd className="font-mono text-[15px] font-semibold tabular-nums text-[#111111]">
                        {formatCentsExact(run.quoteSummary.quote.bookingCostCents)}
                      </dd>
                    </div>
                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7a746b]">
                        Expected arrival
                      </dt>
                      <dd className="text-[14px] font-semibold tabular-nums text-[#111111]">
                        Day {run.quoteSummary.quote.etaDays}
                      </dd>
                    </div>
                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7a746b]">
                        Selected lane
                      </dt>
                      <dd className="flex flex-wrap items-center gap-1.5 text-[14px] font-medium text-[#111111]">
                        <span>{run.quoteSummary.quote.carrier}</span>
                        {run.chosenRouteId && (
                          <span className="rounded-md border border-[#e3dfd8] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#524e49]">
                            {run.chosenRouteId}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7a746b]">
                        Estimated savings
                      </dt>
                      <dd
                        className={`font-mono text-[15px] font-semibold tabular-nums ${
                          run.quoteSummary.savingsCents > 0
                            ? "text-[#245d4b]"
                            : "text-[#111111]"
                        }`}
                      >
                        {formatCentsExact(run.quoteSummary.savingsCents)}
                      </dd>
                    </div>
                  </dl>
                )}

                <Button asChild className="min-h-11 w-full sm:w-auto">
                  <Link href={`/cases/${encodeURIComponent(run.shipmentId)}?run=${encodeURIComponent(run.id)}`}>
                    {canApprove
                      ? run.approvedAt ? "Resume simulated booking" : "Review proposal"
                      : "View submitted proposal"}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>

                <details className="border-t border-[#efede9] pt-3 text-sm">
                  <summary className="cursor-pointer rounded-sm font-medium text-[#3d3a36]">Proposal evidence</summary>
                  <div className="mt-2 space-y-2 text-[#524e49]">
                    <p className="text-xs sm:hidden">
                      Submitted {formatDateTime(run.submittedAt ?? run.createdAt, timeZone)}
                      {run.submittedBy ? ` · ${run.submittedBy}` : ""}
                    </p>
                    {run.quoteSummary?.reasoning && <p className="max-w-3xl leading-relaxed first-letter:uppercase">{formatHumanProse(run.quoteSummary.reasoning)}</p>}
                    <Link href={`/runs/${encodeURIComponent(run.id)}`} className="inline-flex min-h-10 items-center gap-1.5 font-medium text-[#0068c7] hover:underline">
                      <FileText className="size-4" aria-hidden="true" /> View evidence
                    </Link>
                  </div>
                </details>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  );
}
