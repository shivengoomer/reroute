'use client';

import * as React from 'react';
import type { PublicScenario } from '@/lib/contracts';
import { formatDay, formatUsdFromNumber } from '@/frontend/format';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, ArrowRight, Clock, Package, ShieldAlert } from 'lucide-react';

interface ScenarioSelectorProps {
  scenarios: PublicScenario[];
  selectedId: string;
  onSelect: (scenarioId: string) => void;
  disabled?: boolean;
}

export function ScenarioSelector({
  scenarios,
  selectedId,
  onSelect,
  disabled = false,
}: ScenarioSelectorProps) {
  const selected = scenarios.find((s) => s.id === selectedId) ?? scenarios[0] ?? null;

  if (!selected) {
    return null;
  }

  const isDelayed = selected.shipment.currentEtaDays > selected.shipment.deadlineDay;
  const delayGap = Math.max(0, selected.shipment.currentEtaDays - selected.shipment.deadlineDay);

  return (
    <div className="space-y-5">
      {/* Mobile Select (<640px) */}
      <div className="sm:hidden">
        <label
          htmlFor="scenario-mobile-select"
          className="mb-2 block text-[13px] font-semibold text-[#151515]"
        >
          Select seeded scenario
        </label>
        <Select
          value={selected.id}
          onValueChange={onSelect}
          disabled={disabled}
        >
          <SelectTrigger
            id="scenario-mobile-select"
            className="h-11 w-full rounded-xl border-[#dbdbdb] bg-white text-[14px] font-medium text-[#151515]"
          >
            <SelectValue placeholder="Choose a scenario" />
          </SelectTrigger>
          <SelectContent className="bg-white border-[#e5e5e5]">
            {scenarios.map((scenario, idx) => (
              <SelectItem key={scenario.id} value={scenario.id} className="text-[14px]">
                {idx + 1}. {scenario.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Desktop / Tablet Tabs (>=640px) */}
      <div className="hidden sm:block">
        <Tabs value={selected.id} onValueChange={onSelect}>
          <TabsList
            variant="line"
            aria-label="Seeded shipment recovery scenarios"
            className="grid !h-auto w-full grid-cols-2 lg:grid-cols-3 gap-0 rounded-none border-b border-[#e5e5e5] bg-transparent p-0"
          >
            {scenarios.map((scenario, idx) => (
              <TabsTrigger
                key={scenario.id}
                value={scenario.id}
                disabled={disabled}
                className="h-auto min-h-[48px] flex-none justify-start rounded-none border-b-2 border-transparent px-4 py-3 text-left text-[14px] font-medium text-[#646567] transition-colors hover:text-[#151515] data-[state=active]:border-b-[#151515] data-[state=active]:bg-[#f5f5f5] data-[state=active]:font-semibold data-[state=active]:text-[#151515] after:hidden whitespace-normal"
              >
                <span className="mr-2 inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-white border border-[#e5e5e5] text-[11px] font-semibold text-[#151515]">
                  {idx + 1}
                </span>
                <span className="truncate">{scenario.title}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Selected Scenario Preview Card */}
      <div className="rounded-[18px] border border-[#f0f0f0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0f0f0] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] font-medium text-[#646567]">
                {selected.shipment.id}
              </span>
              <Badge
                variant="outline"
                className={
                  selected.shipment.customerTier === 'priority'
                    ? 'rounded-md border-[#eaa700]/40 bg-[#fff7e0] text-[#7a4200] font-semibold text-[12px]'
                    : 'rounded-md border-[#e5e5e5] bg-[#f5f5f5] text-[#3a3b3c] font-semibold text-[12px]'
                }
              >
                {selected.shipment.customerTier === 'priority' ? 'Priority tier' : 'Standard tier'}
              </Badge>
              <Badge
                variant="outline"
                className="rounded-md border-[#e5e5e5] bg-[#f4f7f7] text-[#3a3b3c] text-[12px]"
              >
                Seeded demo data
              </Badge>
            </div>
            <h3 className="font-sora text-[20px] sm:text-[22px] text-[#151515]">
              {selected.title}
            </h3>
            <p className="text-[14px] leading-[1.55] text-[#646567]">{selected.description}</p>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
              isDelayed ? 'bg-[#ffeeee] text-[#8e0b29]' : 'bg-[#eeffff] text-[#006772]'
            }`}
          >
            <Clock className="size-3.5" aria-hidden="true" />
            {isDelayed
              ? `${delayGap}d past deadline`
              : 'On schedule'}
          </div>
        </div>

        {/* Shipment metrics grid */}
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">Lane</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[14px] font-semibold text-[#151515]">
              <span>{selected.shipment.origin}</span>
              <ArrowRight className="size-3.5 shrink-0 text-[#646567]" aria-hidden="true" />
              <span>{selected.shipment.destination}</span>
            </dd>
          </div>

          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">SLA deadline</dt>
            <dd className="mt-1 font-sora text-[16px] text-[#151515]">
              {formatDay(selected.shipment.deadlineDay)}
            </dd>
          </div>

          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">Current ETA</dt>
            <dd
              className={`mt-1 font-sora text-[16px] ${
                isDelayed ? 'text-[#8e0b29]' : 'text-[#006772]'
              }`}
            >
              {formatDay(selected.shipment.currentEtaDays)}
            </dd>
          </div>

          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">Daily SLA penalty</dt>
            <dd className="mt-1 font-sora text-[16px] text-[#151515]">
              {formatUsdFromNumber(selected.sla.penaltyPerDayUsd)}/day
            </dd>
          </div>

          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">Reroute budget cap</dt>
            <dd className="mt-1 font-sora text-[16px] text-[#151515]">
              {formatUsdFromNumber(selected.sla.budgetCapUsd)}
            </dd>
          </div>

          <div className="rounded-xl bg-[#fbfbfb] border border-[#f0f0f0] p-3">
            <dt className="text-[12px] font-medium text-[#646567]">Cargo value</dt>
            <dd className="mt-1 font-sora text-[16px] text-[#151515]">
              {formatUsdFromNumber(selected.shipment.cargoValueUsd)}
            </dd>
          </div>
        </dl>

        {/* Disruption & Carrier Note */}
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-[#f0f0f0] bg-[#fbfbfb] p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#151515]">
              <AlertCircle className="size-3.5 text-[#eaa700]" aria-hidden="true" />
              Disruption report (+{selected.disruption.delayDays}d delay)
            </div>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#3a3b3c]">
              {selected.disruption.summary}
            </p>
          </div>

          <div className="rounded-xl border border-[#f0f0f0] bg-[#fbfbfb] p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#151515]">
              <ShieldAlert className="size-3.5 text-[#00bbcb]" aria-hidden="true" />
              Untrusted carrier note (inspected by policy)
            </div>
            <p className="mt-1.5 font-mono text-[12.5px] leading-[1.55] text-[#3a3b3c]">
              {selected.disruption.carrierNote}
            </p>
          </div>
        </div>

        {/* Seeded alternate route count preview */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#646567]">
          <span className="inline-flex items-center gap-1.5">
            <Package className="size-3.5" aria-hidden="true" />
            {selected.routes.length} candidate alternate quotes seeded for MCP lookup
          </span>
          {selected.transientFailure && (
            <span className="rounded-md bg-[#fff7e0] px-2.5 py-0.5 font-medium text-[#7a4200]">
              Includes simulated transient search timeout test
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
