"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { INDIAN_SAMPLE_CASES } from "@/data/indian-sample-cases";

export function IndianWalkthroughCard() {
  const [selectedId, setSelectedId] = React.useState(
    INDIAN_SAMPLE_CASES[0].id,
  );
  const active =
    INDIAN_SAMPLE_CASES.find((c) => c.id === selectedId) ??
    INDIAN_SAMPLE_CASES[0];

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-black/[0.06] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="clay-well inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E4F4F7] text-[#185A66]">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-base font-semibold text-[#111111]">
                How Reroute works · Indian freight walkthrough
              </CardTitle>
              <CardDescription className="text-xs text-[#555555]">
                Sample corridor data (simulated carrier quotes) showing how AI
                investigation, server math, and human approval work together
              </CardDescription>
            </div>
          </div>

          <Badge
            variant="outline"
            className="rounded-full border-black/[0.08] bg-[#F7F5F2] font-mono text-xs text-[#555555]"
          >
            Sample data · INR (₹)
          </Badge>
        </div>

        {/* Corridor selector pills */}
        <div className="mt-3 flex flex-wrap gap-2">
          {INDIAN_SAMPLE_CASES.map((item) => {
            const isSelected = item.id === active.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? "clay-pill-dark"
                    : "clay-pill-light hover:-translate-y-0.5"
                }`}
              >
                {item.reference} · {item.corridor}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* 4-Step Workflow Explainer */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
            <p className="font-mono text-xs font-semibold text-[#9F1D22]">
              1. Port / hub delay
            </p>
            <p className="mt-1 text-xs font-medium text-[#111111]">
              {active.cargo}
            </p>
            <p className="mt-1 text-xs text-[#555555]">{active.delayReason}</p>
          </div>

          <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
            <p className="font-mono text-xs font-semibold text-[#8A5200]">
              2. Read-only MCP tools
            </p>
            <p className="mt-1 text-xs font-medium text-[#111111]">
              Facts + weather + drive check
            </p>
            <p className="mt-1 text-xs text-[#555555]">
              {active.slaSummary}. Untrusted notes are quarantined.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
            <p className="font-mono text-xs font-semibold text-[#185A66]">
              3. Server policy math
            </p>
            <p className="mt-1 text-xs font-medium text-[#111111]">
              {active.recommendedCarrier} ({active.recommendedCostInr})
            </p>
            <p className="mt-1 text-xs text-[#555555]">
              {active.savingsInr} under {active.budgetCapInr} cap vs{" "}
              {active.exposureInr} hold penalty.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#F7F5F2] p-3.5">
            <p className="font-mono text-xs font-semibold text-[#111111]">
              4. Human HMAC gate
            </p>
            <p className="mt-1 text-xs font-medium text-[#111111]">
              Zero auto-booking
            </p>
            <p className="mt-1 text-xs text-[#555555]">
              Operator signs off on the exact quote before simulated booking.
            </p>
          </div>
        </div>

        {/* Carrier Comparison Table */}
        <div className="overflow-x-auto rounded-[16px] border border-black/[0.08]">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#FAF9F7] text-[#555555]">
                <th className="px-4 py-3 font-medium">Carrier option</th>
                <th className="px-4 py-3 font-medium">Mode</th>
                <th className="px-4 py-3 font-medium">ETA</th>
                <th className="px-4 py-3 font-medium">Quote</th>
                <th className="px-4 py-3 font-medium">SLA penalty</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {active.options.map((opt) => (
                <tr
                  key={opt.carrier}
                  className={opt.chosen ? "bg-[#3AA6B9]/10" : "bg-white"}
                >
                  <td className="px-4 py-3 font-medium text-[#111111]">
                    <span>{opt.carrier}</span>
                    {opt.chosen && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#E4F4F7] px-2 py-0.5 font-mono text-xs font-medium text-[#185A66]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Recommended
                      </span>
                    )}
                    {opt.note && (
                      <span className="ml-2 font-mono text-xs text-[#9F1D22]">
                        ({opt.note})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#555555]">
                    {opt.mode}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#555555]">
                    {opt.eta}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#111111]">
                    {opt.quoteInr}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#555555]">
                    {opt.penaltyInr}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#111111]">
                    {opt.totalInr}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs text-[#555555]">
            <ShieldCheck className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
            <span>
              Simulated carrier quotes &amp; bookings · Server policy runs in
              exact integer cents
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/intake"
              className="clay-pill-light inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium transition-transform hover:-translate-y-0.5"
            >
              Test SLA extraction
            </Link>
            <Link
              href={`/console?scenario=${encodeURIComponent(active.consoleScenario)}`}
              className="clay-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium transition-all"
            >
              Run in Agent Console
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
