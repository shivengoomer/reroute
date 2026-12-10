"use client";
import type { PublicScenario } from "@/lib/contracts";
import { formatDay, formatUsdFromNumber } from "@/frontend/format";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ArrowRight, Clock3, Package } from "lucide-react";

interface ScenarioSelectorProps {
  scenarios: PublicScenario[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  workspaceShipmentIds?: Set<string>;
}
export function ScenarioSelector({
  scenarios,
  selectedId,
  onSelect,
  disabled = false,
  workspaceShipmentIds,
}: ScenarioSelectorProps) {
  const selected = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];
  if (!selected) return null;
  const late = Math.max(
    0,
    selected.shipment.currentEtaDays - selected.shipment.deadlineDay,
  );
  const privateRecord =
    workspaceShipmentIds?.has(selected.id) ||
    workspaceShipmentIds?.has(selected.shipment.id);
  const metrics = [
    {
      label: "Current arrival",
      value: formatDay(selected.shipment.currentEtaDays),
    },
    { label: "SLA deadline", value: formatDay(selected.shipment.deadlineDay) },
    {
      label: "Daily late penalty",
      value: `${formatUsdFromNumber(selected.sla.penaltyPerDayUsd)}/day`,
    },
    {
      label: "Booking budget",
      value: formatUsdFromNumber(selected.sla.budgetCapUsd),
    },
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e6e6e6] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#efebef] px-6 py-4">
        <label
          htmlFor="scenario-select-control"
          className="text-sm font-semibold"
        >
          Choose a shipment
        </label>
        <Select
          value={selected.id}
          onValueChange={onSelect}
          disabled={disabled}
        >
          <SelectTrigger
            id="scenario-select-control"
            className="h-11 w-full rounded-md bg-white text-sm sm:w-[320px]"
          >
            <SelectValue placeholder="Choose a shipment" />
          </SelectTrigger>
          <SelectContent>
            {scenarios.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.title} ·{" "}
                {workspaceShipmentIds?.has(s.id) ||
                workspaceShipmentIds?.has(s.shipment.id)
                  ? "Private"
                  : "Example"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#696969]">
                {selected.shipment.id}
              </span>
              <Badge
                variant="secondary"
                className="border-0 bg-[#eeffff] text-[10px] font-medium text-[#006772]"
              >
                {privateRecord ? "Private shipment" : "Imported record"}
              </Badge>
              <Badge variant="outline" className="text-[10px] font-normal">
                {selected.shipment.customerTier === "priority"
                  ? "Priority customer"
                  : "Standard customer"}
              </Badge>
            </div>
            <h2 className="text-xl font-semibold tracking-[-0.3px]">
              {selected.title}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#696969]">
              {selected.shipment.origin}
              <ArrowRight className="size-3.5" />
              {selected.shipment.destination}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${late ? "bg-[#fff1ec] text-[#a93210]" : "bg-[#edf7f1] text-[#007a5a]"}`}
          >
            <Clock3 className="size-3.5" />
            {late ? `${late} days past deadline` : "On schedule"}
          </span>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-5 border-y border-[#efebef] py-5 lg:grid-cols-4">
          {metrics.map((m) => (
            <div key={m.label}>
              <dt className="text-xs text-[#696969]">{m.label}</dt>
              <dd className="mt-2 text-[17px] font-semibold tabular-nums">
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
        <Accordion type="single" collapsible>
          <AccordionItem value="carrier" className="border-0">
            <AccordionTrigger className="py-4 text-[13px] font-normal text-[#696969]">
              Carrier update &amp; shipment context
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-5 pb-1 text-sm sm:grid-cols-2">
                <div>
                  <p className="font-medium">Disruption report</p>
                  <p className="mt-1 leading-relaxed text-[#696969]">
                    {selected.disruption.summary}
                  </p>
                  <p className="mt-3 text-xs text-[#696969]">
                    Cargo value:{" "}
                    {formatUsdFromNumber(selected.shipment.cargoValueUsd)}
                  </p>
                </div>
                <div>
                  <p className="font-medium">Carrier note · untrusted input</p>
                  <p className="mt-1 break-words leading-relaxed text-[#696969]">
                    {selected.disruption.carrierNote ||
                      "No carrier note attached."}
                  </p>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#696969]">
          <span className="flex items-center gap-1.5">
            <Package className="size-3.5" />
            {selected.routes.length} alternate carrier quotes available
          </span>
          {selected.transientFailure && (
            <span>Includes a simulated search timeout</span>
          )}
        </div>
      </div>
    </section>
  );
}
