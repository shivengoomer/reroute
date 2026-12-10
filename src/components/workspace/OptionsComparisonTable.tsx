'use client';

import * as React from 'react';
import type { Booking, DecisionReport, RouteCost } from '@/lib/contracts';
import {
  formatCentsExact,
  formatDay,
  formatDaysDelta,
  formatMode,
} from '@/frontend/format';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface OptionsComparisonTableProps {
  baseline: RouteCost;
  options: RouteCost[];
  report: DecisionReport;
  budgetCapCents: number;
  booking: Booking | null;
}

export function OptionsComparisonTable({
  baseline,
  options,
  report,
  budgetCapCents,
  booking,
}: OptionsComparisonTableProps) {
  const rows: Array<{ row: RouteCost; isBaseline: boolean }> = [
    { row: baseline, isBaseline: true },
    ...options.map((row) => ({ row, isBaseline: false })),
  ];

  return (
    <div className="rounded-[16px] border border-[#efebef] bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efebef] px-5 py-4 sm:px-6">
        <div>
          <h4 className="font-sora text-[17px] text-[#1d1d1d]">
            Route & total-cost comparison
          </h4>
          <p className="text-[13px] text-[#696969]">
            Provided candidate quotes · Reroute booking budget cap {formatCentsExact(budgetCapCents)}
          </p>
        </div>
        <span className="text-[12px] font-medium text-[#696969]">
          All values deterministic in integer cents
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table className="min-w-[700px]">
          <TableHeader>
            <TableRow className="bg-[#fcfafc] hover:bg-[#fcfafc] border-b border-[#efebef]">
              <TableHead className="px-5 py-3 text-[12px] font-semibold text-[#696969]">
                Route & carrier
              </TableHead>
              <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                Mode
              </TableHead>
              <TableHead className="px-4 py-3 text-[12px] font-semibold text-[#696969]">
                ETA
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                Booking charge
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                SLA penalty
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-[12px] font-semibold text-[#696969]">
                Total exposure
              </TableHead>
              <TableHead className="px-5 py-3 text-right text-[12px] font-semibold text-[#696969]">
                Status
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ row, isBaseline }) => {
              const isChosen =
                !isBaseline &&
                report.chosenRouteId !== null &&
                row.routeId === report.chosenRouteId;
              const isConfirmedBooked =
                booking !== null && booking.routeId === row.routeId;

              return (
                <TableRow
                  key={`${isBaseline ? 'baseline' : 'opt'}-${row.routeId}`}
                  className={
                    isChosen
                      ? 'bg-[#eeffff]/60 hover:bg-[#eeffff]/80 border-b border-[#e5e5e5]'
                      : isBaseline
                        ? 'bg-[#fcfafc] hover:bg-[#F7F5F2] border-b border-[#e6e6e6]'
                        : 'bg-white hover:bg-[#fcfafc] border-b border-[#efebef]'
                  }
                >
                  <TableCell className="px-5 py-3.5">
                    <div className="font-semibold text-[14px] text-[#1d1d1d]">
                      {row.carrier}
                    </div>
                    <div className="font-mono text-[12px] text-[#696969]">
                      {isBaseline ? `${row.routeId} (current leg)` : row.routeId}
                    </div>
                  </TableCell>

                  <TableCell className="px-4 py-3.5 text-[14px] text-[#454245]">
                    {isBaseline ? "Current leg" : formatMode(row.mode)}
                  </TableCell>

                  <TableCell className="px-4 py-3.5">
                    <div className="text-[14px] font-medium text-[#1d1d1d]">
                      {formatDay(row.etaDays)}
                    </div>
                    <div
                      className={`text-[12px] ${
                        row.lateDays > 0 ? 'text-[#8e0b29]' : 'text-[#006772]'
                      }`}
                    >
                      {formatDaysDelta(row.lateDays)}
                    </div>
                  </TableCell>

                  <TableCell className="px-4 py-3.5 text-right font-mono text-[14px] text-[#1d1d1d] tabular-nums">
                    {formatCentsExact(row.bookingCostCents)}
                  </TableCell>

                  <TableCell className="px-4 py-3.5 text-right font-mono text-[14px] text-[#454245] tabular-nums">
                    {formatCentsExact(row.penaltyCents)}
                  </TableCell>

                  <TableCell className="px-4 py-3.5 text-right font-mono text-[14px] font-semibold text-[#1d1d1d] tabular-nums">
                    {formatCentsExact(row.totalCents)}
                  </TableCell>

                  <TableCell className="px-5 py-3.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {isBaseline && (
                        <Badge
                          variant="outline"
                          className="rounded-md border-[#d8d0d9] bg-white text-[#454245] text-[12px]"
                        >
                          Hold baseline
                        </Badge>
                      )}
                      {isConfirmedBooked ? (
                        <Badge className="rounded-md bg-[#151515] text-white text-[12px]">
                          Simulated booked
                        </Badge>
                      ) : isChosen ? (
                        <Badge className="rounded-md bg-[#151515] text-white text-[12px]">
                          {report.decision === 'recommend_reroute'
                            ? 'Recommended (unbooked)'
                            : 'Selected'}
                        </Badge>
                      ) : null}
                      {!isBaseline && !row.withinBudget && (
                        <Badge
                          variant="outline"
                          className="rounded-md border-[#cc4117]/40 bg-[#fff1ec] text-[#a93210] text-[12px]"
                        >
                          Over budget
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
