'use client';

import * as React from 'react';
import type { RouteCost } from '@/lib/contracts';
import { formatCentsExact } from '@/frontend/format';

interface ProposalChartsProps {
  baseline: RouteCost;
  options: RouteCost[];
  chosenRouteId: string | null;
  deadlineDay: number;
  budgetCapCents: number;
}

export function ProposalCharts({
  baseline,
  options,
  chosenRouteId,
  deadlineDay,
  budgetCapCents,
}: ProposalChartsProps) {
  const rows = [
    {
      label: 'Hold baseline',
      routeId: baseline.routeId,
      bookingCents: baseline.bookingCostCents,
      penaltyCents: baseline.penaltyCents,
      totalCents: baseline.totalCents,
      etaDays: baseline.etaDays,
      isBaseline: true,
      isChosen: false,
      withinBudget: baseline.withinBudget,
    },
    ...options.map((opt) => ({
      label: opt.routeId,
      routeId: opt.routeId,
      bookingCents: opt.bookingCostCents,
      penaltyCents: opt.penaltyCents,
      totalCents: opt.totalCents,
      etaDays: opt.etaDays,
      isBaseline: false,
      isChosen: opt.routeId === chosenRouteId,
      withinBudget: opt.withinBudget,
    })),
  ];

  const maxTotalCents = Math.max(
    1,
    baseline.totalCents,
    ...rows.map((r) => r.totalCents),
  );
  const baselinePct = Math.min(100, (baseline.totalCents / maxTotalCents) * 100);
  const maxEta = Math.max(deadlineDay + 1, ...rows.map((r) => r.etaDays));
  const deadlinePct = Math.min(100, (deadlineDay / maxEta) * 100);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Stacked Cost Breakdown (inline CSS bars) */}
      <div className="min-w-0 rounded-[18px] border border-[#f0f0f0] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-sora text-[17px] text-[#151515]">
              Cost breakdown (from integer cents)
            </h4>
            <p className="text-[13px] text-[#646567]">
              Booking charge + SLA penalty · Budget cap {formatCentsExact(budgetCapCents)}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#646567]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#151515]" />
              Booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#f34a60]" />
              Penalty
            </span>
          </div>
        </div>

        <div className="relative space-y-3.5 pt-2">
          {/* Baseline marker line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed border-[#646567]"
            style={{ left: `calc(${baselinePct.toFixed(1)}% * 0.62 + 38%)` }}
          />
          {rows.map((row) => {
            const bookingPct = (row.bookingCents / maxTotalCents) * 100;
            const penaltyPct = (row.penaltyCents / maxTotalCents) * 100;
            return (
              <div
                key={row.routeId}
                className="grid grid-cols-[110px_1fr_82px] items-center gap-3 text-[13px]"
              >
                <span
                  className={`truncate font-medium ${
                    row.isChosen ? 'text-[#006772]' : 'text-[#151515]'
                  }`}
                >
                  {row.label}
                </span>
                <div className="h-6 w-full overflow-hidden rounded-md bg-[#f5f5f5]">
                  <div className="flex h-full w-full">
                    <div
                      style={{ width: `${bookingPct.toFixed(2)}%` }}
                      className="h-full bg-[#151515] transition-[width] duration-300"
                      title={`Booking: ${formatCentsExact(row.bookingCents)}`}
                    />
                    <div
                      style={{ width: `${penaltyPct.toFixed(2)}%` }}
                      className="h-full bg-[#f34a60] transition-[width] duration-300"
                      title={`Penalty: ${formatCentsExact(row.penaltyCents)}`}
                    />
                  </div>
                </div>
                <span className="text-right font-mono text-[12px] font-semibold text-[#151515]">
                  {formatCentsExact(row.totalCents)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-[#646567]">
          Dashed line marks the hold baseline ({formatCentsExact(baseline.totalCents)}).
        </p>
      </div>

      {/* ETA vs Deadline Chart (inline CSS bars) */}
      <div className="min-w-0 rounded-[18px] border border-[#f0f0f0] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-sora text-[17px] text-[#151515]">
              Arrival ETA vs. SLA deadline
            </h4>
            <p className="text-[13px] text-[#646567]">
              Whole days from now · Deadline Day {deadlineDay}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff7e0] px-2.5 py-1 text-[11px] font-semibold text-[#7a4200]">
            Deadline Day {deadlineDay}
          </span>
        </div>

        <div className="relative space-y-3.5 pt-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-[#eaa700]"
            style={{ left: `calc(${deadlinePct.toFixed(1)}% * 0.62 + 38%)` }}
          />
          {rows.map((row) => {
            const widthPct = Math.min(100, (row.etaDays / maxEta) * 100);
            const onTime = row.etaDays <= deadlineDay;
            return (
              <div
                key={row.routeId}
                className="grid grid-cols-[110px_1fr_64px] items-center gap-3 text-[13px]"
              >
                <span
                  className={`truncate font-medium ${
                    row.isChosen ? 'text-[#006772]' : 'text-[#151515]'
                  }`}
                >
                  {row.label}
                </span>
                <div className="h-6 w-full overflow-hidden rounded-md bg-[#f5f5f5]">
                  <div
                    style={{ width: `${widthPct.toFixed(2)}%` }}
                    className={`h-full rounded-md transition-[width] duration-300 ${
                      row.isChosen
                        ? 'bg-[#00bbcb]'
                        : onTime
                          ? 'bg-[#151515]'
                          : 'bg-[#f34a60]'
                    }`}
                  />
                </div>
                <span className="text-right font-mono text-[12px] font-semibold text-[#151515]">
                  Day {row.etaDays}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-[#646567]">
          Amber dashed line marks the SLA deadline (Day {deadlineDay}).
        </p>
      </div>
    </div>
  );
}
