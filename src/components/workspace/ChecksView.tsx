'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Loader2,
  RefreshCw,
  ShieldCheck,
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
      await reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to run connectivity checks.',
      );
    } finally {
      setRunningLive(false);
    }
  }

  const list = checks ?? data?.checks ?? [];
  const timeZone = data?.settings.timezone;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f0f0f0] pb-5">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#151515] sm:text-[32px]">
            System &amp; Connectivity Checks
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[#646567]">
            Server-side readiness for database storage, model credentials, MCP
            boundary, and tracing. Configuration presence does not guarantee
            model output quality.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/evals"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#dbdbdb] bg-white px-4 text-[13.5px] font-medium text-[#151515] hover:bg-[#f4f7f7]"
          >
            <BarChart3 className="size-4" aria-hidden="true" />
            Recorded evals
          </Link>

          {!isViewer && (
            <Button
              type="button"
              disabled={runningLive}
              onClick={() => void handleRunLiveChecks()}
              className="h-10 rounded-full bg-[#000000] px-5 text-[13.5px] font-semibold text-white hover:bg-[#151515]"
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
          className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#f34a60]/40 bg-[#ffeeee] p-4 text-[13.5px] text-[#8e0b29]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadChecks()}
            className="h-9 rounded-full border-[#8e0b29]/30 bg-white px-4 text-[#8e0b29]"
          >
            Retry
          </Button>
        </div>
      )}

      {loading && list.length === 0 ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[18px] border border-[#f0f0f0] bg-white text-[14px] text-[#646567]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Checking system status…
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[18px] border border-[#e5e5e5] bg-[#fbfbfb] p-6 text-[14px] text-[#646567]">
          No system checks were returned.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((check) => (
            <article
              key={check.id}
              className="flex flex-col justify-between gap-3 rounded-[18px] border border-[#e5e5e5] bg-white p-5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      className="size-4 shrink-0 text-[#151515]"
                      aria-hidden="true"
                    />
                    <h2 className="font-sora text-[16px] text-[#151515]">
                      {check.name}
                    </h2>
                  </div>
                  <CheckStatusBadge status={check.status} />
                </div>

                <p className="text-[13.5px] leading-[1.55] text-[#3a3b3c]">
                  {check.detail}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[#f0f0f0] pt-3 text-[11.5px] text-[#646567]">
                <code className="font-mono">{check.id}</code>
                <span>Checked {formatDateTime(check.checkedAt, timeZone)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Recorded Evals Callout */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#e5e5e5] bg-[#f4f7f7] p-5">
        <div>
          <h2 className="font-sora text-[16px] text-[#151515]">
            Scenario policy evaluation suite
          </h2>
          <p className="mt-0.5 text-[13px] text-[#646567]">
            Inspect the committed 6-scenario evaluation table (expected vs. actual
            decisions, route selection, and unauthorized booking count).
          </p>
        </div>
        <Link
          href="/evals"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#dbdbdb] bg-white px-4 text-[13px] font-semibold text-[#151515] hover:bg-[#fbfbfb]"
        >
          Open recorded evals
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
