'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { RouteCost } from '@/lib/contracts';
import { centsToUsdNumber, formatCentsExact } from '@/frontend/format';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

interface ProposalChartsProps {
  baseline: RouteCost;
  options: RouteCost[];
  chosenRouteId: string | null;
  deadlineDay: number;
  budgetCapCents: number;
}

const costChartConfig = {
  bookingUsd: {
    label: 'Booking charge',
    color: '#151515',
  },
  penaltyUsd: {
    label: 'SLA late penalty',
    color: '#f34a60',
  },
} satisfies ChartConfig;

const etaChartConfig = {
  etaDays: {
    label: 'Estimated arrival (days)',
    color: '#00bbcb',
  },
} satisfies ChartConfig;

export function ProposalCharts({
  baseline,
  options,
  chosenRouteId,
  deadlineDay,
  budgetCapCents,
}: ProposalChartsProps) {
  const rows = [
    {
      label: 'Baseline',
      routeId: baseline.routeId,
      bookingUsd: centsToUsdNumber(baseline.bookingCostCents),
      penaltyUsd: centsToUsdNumber(baseline.penaltyCents),
      totalUsd: centsToUsdNumber(baseline.totalCents),
      etaDays: baseline.etaDays,
      isBaseline: true,
      isChosen: false,
      withinBudget: baseline.withinBudget,
    },
    ...options.map((opt) => ({
      label: opt.routeId,
      routeId: opt.routeId,
      bookingUsd: centsToUsdNumber(opt.bookingCostCents),
      penaltyUsd: centsToUsdNumber(opt.penaltyCents),
      totalUsd: centsToUsdNumber(opt.totalCents),
      etaDays: opt.etaDays,
      isBaseline: false,
      isChosen: opt.routeId === chosenRouteId,
      withinBudget: opt.withinBudget,
    })),
  ];

  const maxEta = Math.max(deadlineDay + 1, ...rows.map((r) => r.etaDays));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Stacked Cost Breakdown Chart */}
      <div className="min-w-0 rounded-[18px] border border-[#f0f0f0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="font-sora text-[17px] text-[#151515]">
              Cost breakdown (USD from integer cents)
            </h4>
            <p className="text-[13px] text-[#646567]">
              Booking charge + SLA penalty · Budget cap {formatCentsExact(budgetCapCents)}
            </p>
          </div>
        </div>

        <ChartContainer config={costChartConfig} className="h-[260px] w-full aspect-auto">
          <BarChart data={rows} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#3a3b3c', fontSize: 12 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `$${v.toLocaleString('en-US')}`}
              tick={{ fill: '#646567', fontSize: 12 }}
              width={64}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <span className="font-mono font-medium text-[#151515] tabular-nums">
                      {name === 'bookingUsd' ? 'Booking: ' : 'Penalty: '}$
                      {Number(value).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="bookingUsd" stackId="cost" fill="var(--color-bookingUsd)" radius={[0, 0, 4, 4]} />
            <Bar dataKey="penaltyUsd" stackId="cost" fill="var(--color-penaltyUsd)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </div>

      {/* ETA vs SLA Deadline Chart */}
      <div className="min-w-0 rounded-[18px] border border-[#f0f0f0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="font-sora text-[17px] text-[#151515]">
              Estimated arrival vs. SLA deadline
            </h4>
            <p className="text-[13px] text-[#646567]">
              Dashed rule marks Day {deadlineDay} contract deadline
            </p>
          </div>
        </div>

        <ChartContainer config={etaChartConfig} className="h-[260px] w-full aspect-auto">
          <BarChart data={rows} margin={{ top: 16, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#3a3b3c', fontSize: 12 }}
            />
            <YAxis
              domain={[0, maxEta]}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `D${v}`}
              tick={{ fill: '#646567', fontSize: 12 }}
              width={40}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => (
                    <span className="font-mono font-medium text-[#151515] tabular-nums">
                      Day {String(value)}
                    </span>
                  )}
                />
              }
            />
            <ReferenceLine
              y={deadlineDay}
              stroke="#eaa700"
              strokeWidth={2}
              strokeDasharray="5 4"
              label={{
                value: `Deadline D${deadlineDay}`,
                position: 'insideTopRight',
                fill: '#7a4200',
                fontSize: 11,
              }}
            />
            <Bar dataKey="etaDays" radius={[6, 6, 0, 0]}>
              {rows.map((entry) => (
                <Cell
                  key={entry.label}
                  fill={
                    entry.isChosen
                      ? '#00bbcb'
                      : entry.isBaseline
                        ? '#f34a60'
                        : entry.etaDays <= deadlineDay
                          ? '#151515'
                          : '#dbdbdb'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  );
}
