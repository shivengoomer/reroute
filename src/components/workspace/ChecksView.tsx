'use client';

import { toast } from "sonner";
import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { formatDateTime } from '@/frontend/format';
import { fetchChecks, runLiveChecks } from '@/frontend/saas-api';
import type { SystemCheck } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { CheckStatusBadge } from '@/components/workspace/StatusBadge';
import { Button } from '@/components/ui/button';

export function ChecksView() {
  const { data, isViewer, reload } = useWorkspace();

  const [checks, setChecks] = React.useState<SystemCheck[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [runningLive, setRunningLive] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadChecks = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchChecks(signal);
      if (signal?.aborted) return;
      setChecks(res);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error ? err.message : 'Unable to load system checks.',
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchChecks(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setChecks(res);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load system checks.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  async function handleRunLiveChecks() {
    if (runningLive) return;
    setRunningLive(true);
    setError(null);
    try {
      const updated = await runLiveChecks();
      setChecks(updated);
      if (updated.some(check => check.status !== "pass")) {
        toast.warning("System checks completed. Review the reported issues.");
      } else {
        toast.success("All system checks passed.");
      }
      await reload();
    } catch (err) {
      const message = err instanceof Error
          ? err.message
          : 'Unable to run connectivity checks.';
      setError(message);
      toast.error(message);
    } finally {
      setRunningLive(false);
    }
  }

  const list = checks ?? data?.checks ?? [];
  const timeZone = data?.settings.timezone;
  const passCount = list.filter((c) => c.status === 'pass').length;
  const warnCount = list.filter(
    (c) => c.status === 'warning' || c.status === 'not_configured',
  ).length;
  const failCount = list.filter((c) => c.status === 'fail').length;
  const latestCheck = list[0]?.checkedAt;

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e6e4e1] pb-5">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
            System checks
          </h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#615d59]">
            Verify database connectivity, model routing, approval signing, and external route APIs.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/evals"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#e2ded7] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#f7f5f2]"
          >
            <BarChart3 className="size-4 text-[#615d59]" aria-hidden="true" />
            Recorded evaluations
          </Link>

          {!isViewer && (
            <Button
              type="button"
              disabled={runningLive}
              onClick={() => void handleRunLiveChecks()}
              className="h-10 rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white shadow-none hover:bg-[#2a2a2a]"
            >
              {runningLive ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Running checks…
                </>
              ) : (
                <>
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Run live checks
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-4 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadChecks()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            Retry
          </Button>
        </div>
      )}

      {loading && list.length === 0 ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[18px] border border-[#e6e4e0] bg-white text-[14px] text-[#615d59]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Checking system status…
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[18px] border border-[#e6e4e0] bg-white p-6 text-[14px] text-[#615d59]">
          No system checks were returned.
        </div>
      ) : (
        <section className="overflow-hidden rounded-[18px] border border-[#e6e4e0] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efede9] bg-[#faf8f4] px-5 py-3 text-[12px]">
            <div className="flex flex-wrap items-center gap-4 font-medium">
              <span className="inline-flex items-center gap-1.5 text-[#245d4b]">
                <span aria-hidden="true" className="size-2 rounded-full bg-[#245d4b]" />
                {passCount} passed
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#8c5a18]">
                <span aria-hidden="true" className="size-2 rounded-full bg-[#d2993b]" />
                {warnCount} warning
              </span>
              {failCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#a93210]">
                  <span aria-hidden="true" className="size-2 rounded-full bg-[#cc4117]" />
                  {failCount} failed
                </span>
              )}
            </div>
            {latestCheck && (
              <span className="text-[#615d59] tabular-nums">
                Last checked {formatDateTime(latestCheck, timeZone)}
              </span>
            )}
          </div>

          <ul className="divide-y divide-[#efede9]">
            {list.map((check) => {
              const Icon =
                check.status === 'pass'
                  ? CheckCircle2
                  : check.status === 'fail'
                    ? XCircle
                    : AlertTriangle;
              const iconTone =
                check.status === 'pass'
                  ? 'text-[#245d4b] bg-[#e9f3ee]'
                  : check.status === 'fail'
                    ? 'text-[#a93210] bg-[#fff1ec]'
                    : 'text-[#8c5a18] bg-[#fdf4e6]';

              return (
                <li
                  key={check.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#fcfbf9] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${iconTone}`}
                      aria-hidden="true"
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-semibold text-[#111111]">
                          {check.name}
                        </h2>
                        <code className="rounded bg-[#f3f1ed] px-1.5 py-0.5 font-mono text-[11px] text-[#615d59]">
                          {check.id}
                        </code>
                      </div>
                      <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#524e49]">
                        {check.detail}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 pl-11 sm:pl-4">
                    <CheckStatusBadge status={check.status} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Recorded Evals Callout */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#e6e4e0] bg-[#faf8f4] p-5">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111111]">
            Scenario policy evaluation suite
          </h2>
          <p className="mt-0.5 text-[13px] text-[#524e49]">
            Inspect the recorded evaluation table (expected vs. actual decisions, route selection, and unauthorized booking count).
          </p>
        </div>
        <Link
          href="/evals"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2ded7] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#f2efe9]"
        >
          Open recorded evals
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
