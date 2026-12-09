"use client";

import * as React from "react";
import type { RouteCost } from "@/lib/contracts";
import { formatCentsExact } from "@/frontend/format";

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
      label: "Hold baseline",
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
  const baselinePct = Math.min(
    100,
    (baseline.totalCents / maxTotalCents) * 100,
  );
  const maxEta = Math.max(deadlineDay + 1, ...rows.map((r) => r.etaDays));
  const deadlinePct = Math.min(100, (deadlineDay / maxEta) * 100);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Stacked Cost Breakdown (inline CSS bars) */}
      <div className="min-w-0 rounded-[16px] border border-[#efebef] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-sora text-[17px] text-[#1d1d1d]">
              Cost breakdown
            </h4>
            <p className="text-[13px] text-[#696969]">
              Booking charge + SLA penalty · Budget cap{" "}
              {formatCentsExact(budgetCapCents)}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#696969]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#4a154b]" />
              Booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#c5a1ca]" />
              Penalty
            </span>
          </div>
        </div>

        <div className="relative space-y-3.5 pt-2">
          {/* Baseline marker line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed border-[#696969]"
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
                    row.isChosen ? "text-[#4a154b]" : "text-[#1d1d1d]"
                  }`}
                >
                  {row.label}
                </span>
                <div className="h-6 w-full overflow-hidden rounded-md bg-[#f7f4f8]">
                  <div className="flex h-full w-full">
                    <div
                      style={{ width: `${bookingPct.toFixed(2)}%` }}
                      className="h-full bg-[#4a154b] transition-[width] duration-300"
                      title={`Booking: ${formatCentsExact(row.bookingCents)}`}
                    />
                    <div
                      style={{ width: `${penaltyPct.toFixed(2)}%` }}
                      className="h-full bg-[#c5a1ca] transition-[width] duration-300"
                      title={`Penalty: ${formatCentsExact(row.penaltyCents)}`}
                    />
                  </div>
                </div>
                <span className="text-right font-mono text-[12px] font-semibold text-[#1d1d1d]">
                  {formatCentsExact(row.totalCents)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-[#696969]">
          Dashed line marks the hold baseline (
          {formatCentsExact(baseline.totalCents)}).
        </p>
      </div>

      {/* ETA vs Deadline Chart (inline CSS bars) */}
      <div className="min-w-0 rounded-[16px] border border-[#efebef] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-sora text-[17px] text-[#1d1d1d]">
              Arrival ETA vs. SLA deadline
            </h4>
            <p className="text-[13px] text-[#696969]">
              Whole days from now · Deadline Day {deadlineDay}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4ede4] px-2.5 py-1 text-[11px] font-semibold text-[#696969]">
            Deadline Day {deadlineDay}
          </span>
        </div>

        <div className="relative space-y-3.5 pt-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-[#bba7bc]"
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
                    row.isChosen ? "text-[#4a154b]" : "text-[#1d1d1d]"
                  }`}
                >
                  {row.label}
                </span>
                <div className="h-6 w-full overflow-hidden rounded-md bg-[#f7f4f8]">
                  <div
                    style={{ width: `${widthPct.toFixed(2)}%` }}
                    className={`h-full rounded-md transition-[width] duration-300 ${
                      row.isChosen
                        ? "bg-[#4a154b]"
                        : onTime
                          ? "bg-[#4a154b]"
                          : "bg-[#c5a1ca]"
                    }`}
                  />
                </div>
                <span className="text-right font-mono text-[12px] font-semibold text-[#1d1d1d]">
                  Day {row.etaDays}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-[#696969]">
          Dashed line marks the SLA deadline (Day {deadlineDay}).
        </p>
      </div>
    </div>
  );
}
