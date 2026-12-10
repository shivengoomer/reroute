'use client';
import { Input } from "@/components/ui/input";
import { safeCsvCell } from '@/frontend/safe-values';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity as ActivityIcon,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { formatDateTime } from '@/frontend/format';
import { fetchActivity } from '@/frontend/saas-api';
import type { ActivityView as ActivityRecord } from '@/lib/saas-contracts';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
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


function triggerDownload(filename: string, mimeType: string, content: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function ActivityView({ embedded = false }: { embedded?: boolean }) {
  const { data, isDemo } = useWorkspace();

  const [items, setItems] = React.useState<ActivityRecord[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState('');
  const [kindFilter, setKindFilter] = React.useState('all');

  const loadActivity = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchActivity(signal);
      if (signal?.aborted) return;
      setItems(res.activity);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error ? err.message : 'Unable to load workspace activity.',
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchActivity(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.activity);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load workspace activity.',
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
    () => data?.activity ?? items ?? [],
    [data?.activity, items],
  );
  const timeZone = data?.settings.timezone;

  const kinds = React.useMemo(() => {
    return Array.from(new Set(list.map((entry) => entry.kind))).sort();
  }, [list]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((entry) => {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.kind.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        (entry.entityId?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [list, query, kindFilter]);

  function handleExportJson() {
    const sanitized = filtered.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      message: entry.message,
      entityId: entry.entityId,
      actor: entry.actor,
      createdAt: entry.createdAt,
    }));
    triggerDownload(
      'reroute-activity.json',
      'application/json;charset=utf-8',
      JSON.stringify(sanitized, null, 2),
    );
  }

  function handleExportCsv() {
    const headers = ['id', 'kind', 'message', 'entityId', 'actor', 'createdAt'];
    const rows = filtered.map((entry) =>
      [
        entry.id,
        entry.kind,
        entry.message,
        entry.entityId ?? '',
        entry.actor,
        entry.createdAt,
      ]
        .map(safeCsvCell)
        .join(','),
    );
    triggerDownload(
      'reroute-activity.csv',
      'text/csv;charset=utf-8',
      [headers.join(','), ...rows].join('\n'),
    );
  }

  return (
    <div className="space-y-6">
      {!embedded && <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#efebef] pb-5">
        <div>
          <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            Activity &amp; Audit Log
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            Recorded workspace events for shipments, analyses, approvals,
            rejections, and settings updates.
          </p>
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="h-9 rounded-full border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleExportJson}
              className="h-9 rounded-full border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export JSON
            </Button>
          </div>
        )}
      </div>

      }
      {/* Filter Bar */}
      {list.length > 0 && (
        <div className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 sm:grid-cols-[1.5fr_1fr]">
          <div className="relative">
            <label htmlFor="activity-search" className="sr-only">
              Search activity
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#696969]"
              aria-hidden="true"
            />
            <Input
              id="activity-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search message, actor, entity ID…"
              className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white pr-3.5 pl-10 text-[14px] text-[#1d1d1d] placeholder:text-[#999] focus:border-[#1d1d1d] focus:outline-none"
            />
          </div>

          <Select value={kindFilter} onValueChange={setKindFilter}>
            <SelectTrigger
              aria-label="Filter by event kind"
              className="h-10 w-full rounded-[12px] border-[#d8d0d9] bg-white text-[14px] text-[#1d1d1d]"
            >
              <SelectValue placeholder="Event kind" />
            </SelectTrigger>
            <SelectContent className="bg-white border-[#e6e6e6]">
              <SelectItem value="all">All event kinds</SelectItem>
              {kinds.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {kind}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {loading && !items ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading activity…
        </div>
      ) : error && !items ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadActivity()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-6 sm:p-8">
          <div className="max-w-[560px] space-y-3">
            <ActivityIcon className="size-6 text-[#151515]" aria-hidden="true" />
            <h2 className="font-sora text-[20px] text-[#1d1d1d]">
              {isDemo ? 'No activity in demo mode' : 'No audit events recorded yet'}
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#696969]">
              {isDemo
                ? 'Demo mode does not fabricate audit activity. Sign in to create a workspace and record real shipment, analysis, and approval events.'
                : 'Workspace events appear here automatically when shipments are created or edited, runs complete, or proposals are approved or rejected.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {isDemo ? (
                <Link
                  href="/login?next=/activity"
                  className="inline-flex h-10 items-center rounded-full bg-[#151515] px-5 text-[14px] font-semibold text-white hover:bg-black"
                >
                  Sign in to workspace
                </Link>
              ) : (
                <Link
                  href="/shipments"
                  className="inline-flex h-10 items-center rounded-full bg-[#151515] px-5 text-[14px] font-semibold text-white hover:bg-black"
                >
                  Go to shipments
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-6 text-center">
          <p className="text-[14px] font-medium text-[#1d1d1d]">
            No activity matches your search or filter.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[16px] border border-[#e6e6e6] bg-white">
          <div className="overflow-x-auto">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow className="border-b border-[#efebef] bg-[#fcfafc] hover:bg-[#fcfafc]">
                  <TableHead className="px-5 py-3 text-[12px] font-semibold text-[#696969]">
                    Kind
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Event
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Actor
                  </TableHead>
                  <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                    Entity ID
                  </TableHead>
                  <TableHead className="px-5 py-3 text-right text-[12px] font-semibold text-[#696969]">
                    Timestamp
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow
                    key={entry.id}
                    className="border-b border-[#efebef] last:border-b-0 hover:bg-[#fcfafc]"
                  >
                    <TableCell className="px-5 py-3.5">
                      <span className="rounded-[8px] border border-[#e6e6e6] bg-[#f7f3f8] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#1d1d1d]">
                        {entry.kind}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-[14px] text-[#1d1d1d]">
                      {entry.message}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-[13px] text-[#454245]">
                      {entry.actor}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 font-mono text-[12px] text-[#696969]">
                      {entry.entityId ?? '—'}
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right text-[12px] text-[#696969]">
                      {formatDateTime(entry.createdAt, timeZone)}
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
