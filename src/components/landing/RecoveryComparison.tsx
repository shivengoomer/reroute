"use client";

import type { CSSProperties } from "react";
import { ArrowUpRight, Check, Plane, TrainFront, Truck } from "lucide-react";

export interface ComparisonRoute {
  id: string;
  label: string;
  etaDay: number;
  priceCents: number;
  penaltyCents: number;
  totalCents: number;
}

export interface RecoveryComparisonProps {
  budgetCents: number;
  onBudgetChange: (cents: number) => void;
  routes: readonly ComparisonRoute[];
  recommended: ComparisonRoute | null;
  holdCents: number;
}

const wholeUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const exactUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const headlineStyle: CSSProperties = {
  fontFamily: "Georgia, serif",
};

function formatUsd(cents: number): string {
  const rounded = Math.round(cents);
  return (rounded % 100 === 0 ? wholeUsdFormatter : exactUsdFormatter).format(
    rounded / 100,
  );
}

function getRouteIcon(route: ComparisonRoute) {
  const key = `${route.id} ${route.label}`.toLowerCase();
  if (key.includes("air") || key.includes("plane")) return Plane;
  if (key.includes("road") || key.includes("truck")) return Truck;
  if (key.includes("rail") || key.includes("train")) return TrainFront;
  return ArrowUpRight;
}

export function RecoveryComparison({
  budgetCents,
  onBudgetChange,
  routes,
  recommended,
  holdCents,
}: RecoveryComparisonProps) {
  const lowestRoute = routes.reduce<ComparisonRoute | null>(
    (best, route) =>
      !best || route.totalCents < best.totalCents ? route : best,
    null,
  );

  const primaryTotalCents = recommended
    ? recommended.totalCents
    : Math.max(0, (lowestRoute?.totalCents ?? budgetCents) - budgetCents);
  const exposureDiffCents = recommended
    ? holdCents - recommended.totalCents
    : lowestRoute
      ? holdCents - lowestRoute.totalCents
      : 0;
  const budgetMarginCents = recommended
    ? budgetCents - recommended.totalCents
    : lowestRoute
      ? budgetCents - lowestRoute.totalCents
      : 0;

  const rationale = recommended
    ? exposureDiffCents >= 0
      ? `Lowest qualifying total cost, reducing expected exposure by ${formatUsd(exposureDiffCents)} compared with a ${formatUsd(holdCents)} hold.`
      : `Lowest qualifying total cost, ${formatUsd(Math.abs(exposureDiffCents))} above the ${formatUsd(holdCents)} hold baseline.`
    : lowestRoute
      ? `The lowest option costs ${formatUsd(lowestRoute.totalCents)}, above your ${formatUsd(budgetCents)} budget. A person must review the next step.`
      : `No recovery routes available against the ${formatUsd(holdCents)} hold exposure.`;

  return (
    <section
      className="w-full min-w-0 text-[#292722]"
      aria-label="Recovery comparison"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3
          className="text-2xl leading-tight tracking-tight sm:text-[28px]"
          style={headlineStyle}
        >
          {recommended
            ? `${recommended.label} is the best fit.`
            : "Escalate for review"}
        </h3>
        <div className="text-3xl font-medium tracking-tight tabular-nums sm:text-[34px]">
          {formatUsd(primaryTotalCents)}
          <span className="mt-1 block text-right text-[10px] font-normal tracking-normal text-[#8e8577]">
            {recommended ? "total exposure" : "budget shortfall"}
          </span>
        </div>
      </div>

      <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-[#8e8577]">
        {rationale}
      </p>

      <dl className="mt-6 grid grid-cols-3 border-y border-[#e5dfd3]">
        <div className="py-3 pr-2 sm:py-3.5 sm:pr-4">
          <dt className="text-[11px] text-[#8e8577]">ETA</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums sm:text-base">
            {recommended ? `Day ${recommended.etaDay}` : "On hold"}
          </dd>
        </div>
        <div className="border-l border-[#e5dfd3] px-2 py-3 sm:px-4 sm:py-3.5">
          <dt className="text-[11px] text-[#8e8577]">Budget remaining</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums sm:text-base">
            {recommended
              ? budgetMarginCents >= 0
                ? formatUsd(budgetMarginCents)
                : `-${formatUsd(Math.abs(budgetMarginCents))}`
              : lowestRoute
                ? `-${formatUsd(Math.abs(budgetMarginCents))}`
                : "—"}
          </dd>
        </div>
        <div className="border-l border-[#e5dfd3] py-3 pl-2 sm:py-3.5 sm:pl-4">
          <dt className="text-[11px] text-[#8e8577]">Late fees</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums sm:text-base">
            {recommended ? formatUsd(recommended.penaltyCents) : "—"}
          </dd>
        </div>
      </dl>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-0 border-collapse text-left">
          <thead>
            <tr className="border-b border-[#e5dfd3] text-[10px] uppercase tracking-[0.08em] text-[#8e8577] sm:text-[11px]">
              <th scope="col" className="py-2 pr-2 font-normal sm:px-3">
                Route
              </th>
              <th
                scope="col"
                className="py-2 px-1.5 text-right font-normal whitespace-nowrap sm:px-3"
              >
                Quote
              </th>
              <th
                scope="col"
                className="py-2 px-1.5 text-right font-normal whitespace-nowrap sm:px-3"
              >
                Late fees
              </th>
              <th
                scope="col"
                className="py-2 pl-1.5 text-right font-normal whitespace-nowrap sm:px-3"
              >
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {routes.map((route) => {
              const isSelected = recommended?.id === route.id;
              const Icon = getRouteIcon(route);
              return (
                <tr
                  key={route.id}
                  className={`border-b border-[#e5dfd3] last:border-b-0 ${
                    isSelected ? "bg-[#f4efe6]" : ""
                  }`}
                >
                  <td
                    className={`py-2.5 pr-2 sm:px-3 sm:py-3 ${
                      isSelected ? "shadow-[inset_2px_0_0_#68796c]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2.5">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected ? "text-[#68796c]" : "text-[#8e8577]"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-medium sm:text-sm">
                          <span>{route.label}</span>
                          {isSelected ? (
                            <>
                              <Check
                                className="h-3 w-3 shrink-0 text-[#68796c]"
                                aria-hidden="true"
                              />
                              <span className="sr-only">Recommended</span>
                            </>
                          ) : null}
                        </div>
                        <div className="text-[11px] tabular-nums text-[#8e8577]">
                          Day {route.etaDay}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-1.5 py-2.5 text-right text-xs tabular-nums text-[#8e8577] whitespace-nowrap sm:px-3 sm:py-3 sm:text-sm">
                    {formatUsd(route.priceCents)}
                  </td>
                  <td className="px-1.5 py-2.5 text-right text-xs tabular-nums text-[#8e8577] whitespace-nowrap sm:px-3 sm:py-3 sm:text-sm">
                    {formatUsd(route.penaltyCents)}
                  </td>
                  <td className="py-2.5 pl-1.5 text-right text-xs font-medium tabular-nums whitespace-nowrap sm:px-3 sm:py-3 sm:text-sm">
                    {formatUsd(route.totalCents)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6 border-t border-[#e5dfd3] pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <label
            htmlFor="recovery-budget"
            className="text-xs font-medium sm:text-sm"
          >
            Recovery budget
          </label>
          <span className="text-sm font-medium tabular-nums sm:text-base">
            {formatUsd(budgetCents)}
          </span>
        </div>

        <input
          id="recovery-budget"
          type="range"
          min={250000}
          max={650000}
          step={10000}
          value={budgetCents}
          onChange={(event) => onBudgetChange(Number(event.target.value))}
          aria-valuetext={formatUsd(budgetCents)}
          className="mt-2 block h-9 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-[3px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[#e2dbd0] [&::-moz-range-track]:h-[3px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[#e2dbd0] [&::-webkit-slider-thumb]:-mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#292722] focus-visible:ring-offset-4 focus-visible:ring-offset-[#faf7f2] [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#faf7f2] [&::-moz-range-thumb]:bg-[#292722] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#faf7f2] [&::-webkit-slider-thumb]:bg-[#292722]"
        />

        <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-[#8e8577]">
          <span>{formatUsd(250000)}</span>
          <span>{formatUsd(650000)}</span>
        </div>

        {!recommended ? (
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#292722]">
            <ArrowUpRight
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#68796c]"
              aria-hidden="true"
            />
            <span>
              No option fits. Reroute escalates for human review; nothing is
              booked automatically.
            </span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
