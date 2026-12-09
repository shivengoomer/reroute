'use client';
import { Input } from "@/components/ui/input";

import * as React from 'react';
import Link from 'next/link';
import { History, Loader2, RefreshCw, Search, Terminal } from 'lucide-react';
import { formatDateTime, formatDurationMs } from '@/frontend/format';
import { fetchRuns } from '@/frontend/saas-api';
import type { RunSummary } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { DecisionBadge, RunStatusBadge } from '@/components/workspace/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function RunsListView() {
  const { data, isDemo } = useWorkspace();

  const [runs, setRuns] = React.useState<RunSummary[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState('');
  const [modeFilter, setModeFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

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
        err instanceof Error ? err.message : 'Unable to load run history.',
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
          err instanceof Error ? err.message : 'Unable to load run history.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const list = React.useMemo(
    () => data?.runs ?? runs ?? [],
    [data?.runs, runs],
  );
  const timeZone = data?.settings.timezone;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((run) => {
      if (modeFilter !== 'all' && run.mode !== modeFilter) return false;
      if (statusFilter !== 'all' && run.status !== statusFilter) return false;
      if (!q) return true;
      return (
        run.id.toLowerCase().includes(q) ||
        run.shipmentReference.toLowerCase().includes(q) ||
        run.title.toLowerCase().includes(q) ||
        (run.chosenRouteId?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [list, query, modeFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f0f0f0] pb-5">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#151515] sm:text-[32px]">
            Run History
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[#646567]">
            Recorded live agent runs and deterministic previews across your
            workspace.
          </p>
        </div>

        <Link
          href="/console"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#000000] px-5 text-[13.5px] font-semibold text-white hover:bg-[#151515]"
        >
          <Terminal className="size-4" aria-hidden="true" />
          New analysis
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-[18px] border border-[#e5e5e5] bg-[#fbfbfb] p-4 sm:grid-cols-3">
        <div className="relative">
          <label htmlFor="runs-search" className="sr-only">
            Search runs
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#646567]"
            aria-hidden="true"
          />
          <Input
            id="runs-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search run ID, shipment, route…"
            className="h-10 w-full rounded-[12px] border border-[#dbdbdb] bg-white pr-3.5 pl-10 text-[13.5px] text-[#151515] placeholder:text-[#999] focus:border-[#151515] focus:outline-none"
          />
        </div>

        <Select value={modeFilter} onValueChange={setModeFilter}>
          <SelectTrigger
            aria-label="Filter by run mode"
            className="h-10 w-full rounded-[12px] border-[#dbdbdb] bg-white text-[13.5px] text-[#151515]"
          >
            <SelectValue placeholder="Mode" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e5e5e5]">
            <SelectItem value="all">All modes</SelectItem>
            <SelectItem value="live">Live agent runs</SelectItem>
            <SelectItem value="preview">Preview comparisons</SelectItem>
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger
            aria-label="Filter by run status"
            className="h-10 w-full rounded-[12px] border-[#dbdbdb] bg-white text-[13.5px] text-[#151515]"
          >
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e5e5e5]">
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="awaiting_approval">Awaiting approval</SelectItem>
            <SelectItem value="booked">Booked (sim)</SelectItem>
            <SelectItem value="hold">Hold</SelectItem>
            <SelectItem value="escalate">Escalated</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading && !runs ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[18px] border border-[#f0f0f0] bg-white text-[14px] text-[#646567]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading run history…
        </div>
      ) : error && !runs ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#f34a60]/40 bg-[#ffeeee] p-5 text-[14px] text-[#8e0b29]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadRuns()}
            className="h-9 rounded-full border-[#8e0b29]/30 bg-white px-4 text-[#8e0b29]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[18px] border border-[#e5e5e5] bg-[#fbfbfb] p-6 sm:p-8">
          <div className="max-w-[560px] space-y-3">
            <History className="size-6 text-[#006772]" aria-hidden="true" />
            <h2 className="font-sora text-[20px] text-[#151515]">
              {isDemo ? 'No run history in demo mode' : 'No recorded runs yet'}
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#646567]">
              {isDemo
                ? 'Demo mode does not fabricate run history. Sign in to save runs, or open the Recovery Console to test an analysis in this browser session.'
                : 'Open the Recovery Console and run a live analysis or preview comparison to record run history.'}
            </p>
            <Link
              href="/console"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#000000] px-5 text-[13.5px] font-semibold text-white hover:bg-[#151515]"
            >
              <Terminal className="size-4" aria-hidden="true" />
              Open Recovery Console
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[18px] border border-[#f0f0f0] bg-[#fbfbfb] p-6 text-center">
          <p className="text-[14px] font-medium text-[#151515]">
            No runs match your filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setModeFilter('all');
              setStatusFilter('all');
            }}
            className="mt-2 text-[13px] font-semibold text-[#151515] underline underline-offset-4"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[18px] border border-[#e5e5e5] bg-white">
          <div className="overflow-x-auto">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow className="border-b border-[#f0f0f0] bg-[#fbfbfb] hover:bg-[#fbfbfb]">
                  <TableHead className="px-5 py-3 text-[12px] font-semibold text-[#646567]">
                    Run &amp; Shipment
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#646567]">
                    Mode
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#646567]">
                    Status
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#646567]">
                    Decision &amp; Lane
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#646567]">
                    Tokens / Latency
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#646567]">
                    Created
                  </TableHead>
                  <TableHead className="px-5 py-3 text-right text-[12px] font-semibold text-[#646567]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((run) => (
                  <TableRow
                    key={run.id}
                    className="border-b border-[#f0f0f0] last:border-b-0 hover:bg-[#fbfbfb]"
                  >
                    <TableCell className="px-5 py-3.5">
                      <Link
                        href={`/runs/${encodeURIComponent(run.id)}`}
                        className="font-mono text-[13px] font-semibold text-[#151515] hover:underline"
                      >
                        {run.shipmentReference}
                      </Link>
                      <div className="mt-0.5 text-[12.5px] text-[#646567]">
                        {run.title}
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5">
                      <span className="rounded-[8px] border border-[#e5e5e5] bg-[#f4f7f7] px-2 py-0.5 text-[12px] font-medium text-[#151515]">
                        {run.mode}
                      </span>
                    </TableCell>

                    <TableCell className="px-4 py-3.5">
                      <RunStatusBadge status={run.status} />
                    </TableCell>

                    <TableCell className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <DecisionBadge decision={run.decision} />
                        {run.chosenRouteId && (
                          <span className="font-mono text-[12px] text-[#3a3b3c]">
                            {run.chosenRouteId}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 text-right font-mono text-[12px] text-[#646567] tabular-nums">
                      <div>
                        {(run.inputTokens + run.outputTokens).toLocaleString()} tok
                      </div>
                      <div>{formatDurationMs(run.durationMs)}</div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 text-[12px] text-[#646567]">
                      {formatDateTime(run.createdAt, timeZone)}
                    </TableCell>

                    <TableCell className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          href={`/runs/${encodeURIComponent(run.id)}`}
                          className="inline-flex h-8 items-center rounded-full border border-[#e5e5e5] bg-white px-3 text-[12px] font-medium text-[#151515] hover:bg-[#f4f7f7]"
                        >
                          Detail
                        </Link>
                        <Link
                          href={`/console?run=${encodeURIComponent(run.id)}`}
                          className="inline-flex h-8 items-center rounded-full bg-[#151515] px-3 text-[12px] font-semibold text-white hover:bg-black"
                        >
                          Restore
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
