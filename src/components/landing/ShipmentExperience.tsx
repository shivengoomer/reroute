"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Clock,
  Lock,
  Route,
  ShieldCheck,
} from "lucide-react";
import type { RouteCost } from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BlurText } from "@/components/reactbits/BlurText";
import { CountUp } from "@/components/reactbits/CountUp";
import { Magnet } from "@/components/reactbits/Magnet";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";

type Quote = {
  carrier: string;
  mode: string;
  etaDays: number;
  totalCents: number;
  bookingCostCents: number;
};

export type ShipmentExample = {
  origin: string;
  destination: string;
  currentDays: number;
  deadlineDays: number;
  penaltyPerDayCents: number;
  baselineCents: number;
  savingsCents: number;
  budgetCents: number;
  chosen: Quote;
  alternate: Quote;
  options: RouteCost[];
};

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value / 100);

const MCP_TOOLS = [
  {
    name: "get_shipment",
    perm: "read",
    note: "Origin, destination, deadline, customer tier, and current ETA.",
  },
  {
    name: "check_carrier_status",
    perm: "read",
    note: "Disruption summary and untrusted carrier note (injection quarantined).",
  },
  {
    name: "get_sla_contract",
    perm: "read",
    note: "Daily late penalty rate and inclusive booking budget cap.",
  },
  {
    name: "search_alternate_routes",
    perm: "read",
    note: "Candidate carrier quotes and ETAs with bounded retry handling.",
  },
  {
    name: "estimate_cost",
    perm: "read",
    note: "Deterministic integer-cent policy calculation and ranking.",
  },
  {
    name: "draft_customer_notice",
    perm: "read",
    note: "Drafts customer communication text only; never dispatches.",
  },
  {
    name: "book_reroute",
    perm: "book",
    note: "Simulated carrier booking gated by a signed exact-price approval token.",
  },
] as const;

export function ShipmentExperience({ example }: { example: ShipmentExample }) {
  const lateDays = Math.max(0, example.currentDays - example.deadlineDays);

  return (
    <section id="top" className="bg-white text-[#151515]">
      <span id="story" className="sr-only" />

      {/* 1. Hero Band */}
      <div className="relative overflow-hidden border-b border-[#ececec] bg-[#f9faf8]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 100% 10%, rgba(255,246,223,0.65), transparent 48%), radial-gradient(ellipse at 0% 90%, rgba(233,249,249,0.7), transparent 48%)",
          }}
        />
        <div className="relative mx-auto max-w-[1320px] px-5 pt-28 pb-12 sm:pl-16 sm:pr-10 md:pt-36 md:pb-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
            <div className="space-y-6">
              <Badge
                variant="outline"
                className="rounded-full border-[#e5e5e5] bg-white px-3 py-1 text-[12px] font-medium text-[#646567]"
              >
                <span className="mr-1.5 inline-block size-2 rounded-full bg-[#00bbcb]" />
                Shipment recovery, considered
              </Badge>

              <h1 className="font-sora text-[42px] leading-[1.05] tracking-[-0.04em] text-[#151515] sm:text-[62px]">
                <BlurText text="Plans change. Price the recovery." />
              </h1>

              <p className="max-w-[520px] text-[16px] leading-[1.65] text-[#646567] sm:text-[18px]">
                Compare reroute quotes against SLA late penalties and your
                booking budget before approving a single simulated move.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Magnet>
                  <Button
                    asChild
                    size="lg"
                    className="h-12 rounded-full bg-[#151515] px-7 text-[14px] font-semibold text-white hover:bg-black"
                  >
                    <Link href="/console">
                      Open console
                      <ArrowUpRight className="ml-1 size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </Magnet>

                <Magnet strength={0.14}>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="h-12 rounded-full border-[#dbdbdb] bg-white/90 px-6 text-[14px] font-medium text-[#151515] hover:border-[#151515] hover:bg-white"
                  >
                    <Link href="/console?scenario=express">Run an example</Link>
                  </Button>
                </Magnet>
              </div>
            </div>

            <SpotlightCard
              spotlightColor="rgba(0, 187, 203, 0.16)"
              className="p-6 shadow-[0_24px_64px_-32px_rgba(0,0,0,0.16)]"
            >
              <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#151515]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-[#006772]" aria-hidden="true" />
                  Scenario 1 · {example.origin} → {example.destination}
                </span>
                <Badge className="rounded-full bg-[#fff7e0] text-[#7a4200] hover:bg-[#fff7e0]">
                  Not booked
                </Badge>
              </div>

              <Separator className="my-4 bg-[#f0f0f0]" />

              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="font-sora text-[18px] text-[#151515]">
                    {example.chosen.carrier}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#646567]">
                    {example.chosen.mode} · arrives Day {example.chosen.etaDays} (deadline Day{" "}
                    {example.deadlineDays})
                  </p>
                </div>
                <strong className="font-sora text-[28px] tracking-[-0.02em] text-[#151515]">
                  {money(example.chosen.bookingCostCents)}
                </strong>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-[12px] border border-[#f0f0f0] bg-[#fbfbfb] p-3">
                  <span className="text-[11px] font-medium text-[#646567]">
                    Hold baseline
                  </span>
                  <p className="mt-0.5 font-sora text-[17px] text-[#151515]">
                    {money(example.baselineCents)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[#b7eef2] bg-[#eeffff] p-3">
                  <span className="text-[11px] font-medium text-[#006772]">
                    Net savings
                  </span>
                  <p className="mt-0.5 font-sora text-[17px] text-[#006772]">
                    {money(example.savingsCents)}
                  </p>
                </div>
              </div>

              <p className="mt-4 flex items-center gap-1.5 text-[12px] font-medium text-[#006772]">
                <Check className="size-3.5" aria-hidden="true" />
                Within the {money(example.budgetCents)} booking budget
              </p>
            </SpotlightCard>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#ececec] pt-6 text-[12px] text-[#646567]">
            <p>
              Worked example from Scenario 1 · {example.origin} → {example.destination} · Seeded
              data; all bookings are simulated.
            </p>
            <a
              href="#the-delay"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-white px-3.5 py-1.5 font-medium text-[#151515] hover:border-[#151515]"
            >
              See the math <ArrowDown className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* 2. The delay & 3. The options priced */}
      <div
        id="the-delay"
        className="mx-auto max-w-[1320px] px-5 py-20 sm:pl-16 sm:pr-10"
      >
        <div className="max-w-[680px] space-y-3">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#646567]">
            <span className="size-2 rounded-full bg-[#00bbcb]" />
            01 / The delay &amp; 02 / The options priced
          </p>
          <h2 className="font-sora text-[30px] leading-[1.12] tracking-[-0.03em] text-[#151515] sm:text-[42px]">
            <CountUp to={lateDays} suffix=" days late" /> costs{" "}
            <CountUp to={example.baselineCents / 100} prefix="$" /> in SLA penalties.
          </h2>
          <p className="text-[15px] leading-[1.65] text-[#646567]">
            Current arrival is Day {example.currentDays} against a Day{" "}
            {example.deadlineDays} deadline. Holding the current lane accrues{" "}
            {money(example.penaltyPerDayCents)}/day.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <SpotlightCard spotlightColor="rgba(243, 74, 96, 0.12)" className="p-5">
            <div className="flex items-center justify-between text-[13px] font-medium text-[#646567]">
              <span>Days past deadline</span>
              <Clock className="size-4 text-[#8e0b29]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-sora text-[32px] text-[#151515]">
              <CountUp to={lateDays} suffix=" days" />
            </p>
            <p className="mt-1 text-[12px] text-[#646567]">
              Day {example.currentDays} ETA vs Day {example.deadlineDays} SLA
            </p>
          </SpotlightCard>

          <SpotlightCard spotlightColor="rgba(234, 167, 0, 0.14)" className="p-5">
            <div className="flex items-center justify-between text-[13px] font-medium text-[#646567]">
              <span>Hold baseline penalty</span>
              <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                $0 booking
              </Badge>
            </div>
            <p className="mt-2 font-sora text-[32px] text-[#151515]">
              <CountUp to={example.baselineCents / 100} prefix="$" />
            </p>
            <p className="mt-1 text-[12px] text-[#646567]">
              {lateDays} × {money(example.penaltyPerDayCents)}/day
            </p>
          </SpotlightCard>

          <SpotlightCard spotlightColor="rgba(0, 187, 203, 0.16)" className="p-5">
            <div className="flex items-center justify-between text-[13px] font-medium text-[#646567]">
              <span>Best recovery total</span>
              <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                Saves {money(example.savingsCents)}
              </Badge>
            </div>
            <p className="mt-2 font-sora text-[32px] text-[#151515]">
              <CountUp to={example.chosen.totalCents / 100} prefix="$" />
            </p>
            <p className="mt-1 text-[12px] text-[#646567]">
              Budget cap {money(example.budgetCents)} inclusive
            </p>
          </SpotlightCard>
        </div>

        <Card className="mt-8 overflow-hidden rounded-[18px] border-[#e5e5e5] shadow-none">
          <CardHeader className="border-b border-[#e5e5e5] bg-[#fbfbfb] py-4">
            <CardTitle className="font-sora text-[16px] font-medium text-[#151515]">
              Worked pricing comparison (Scenario 1)
            </CardTitle>
            <CardDescription className="font-mono text-[12px] text-[#646567]">
              total = booking + max(0, eta - deadline) × penalty_per_day
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-6">Option</TableHead>
                  <TableHead className="px-6">Booking</TableHead>
                  <TableHead className="px-6">ETA</TableHead>
                  <TableHead className="px-6">Late Penalty</TableHead>
                  <TableHead className="px-6 text-right">Total Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-[#fbfbfb]">
                  <TableCell className="px-6 font-medium text-[#151515]">
                    Hold current route (baseline)
                  </TableCell>
                  <TableCell className="px-6 font-mono">$0</TableCell>
                  <TableCell className="px-6">Day {example.currentDays}</TableCell>
                  <TableCell className="px-6 font-mono text-[#8e0b29]">
                    {money(example.baselineCents)}
                  </TableCell>
                  <TableCell className="px-6 text-right font-mono font-semibold text-[#151515]">
                    {money(example.baselineCents)}
                  </TableCell>
                </TableRow>
                {example.options.map((opt) => {
                  const isBest = opt.routeId === "air-express";
                  return (
                    <TableRow
                      key={opt.routeId}
                      className={isBest ? "bg-[#eeffff]/60" : undefined}
                    >
                      <TableCell className="px-6 font-medium text-[#151515]">
                        <span className="inline-flex items-center gap-2">
                          <Route className="size-3.5" aria-hidden="true" />
                          {opt.mode.toUpperCase()} ({opt.routeId})
                          {isBest && (
                            <Badge
                              variant="outline"
                              className="rounded-full border-[#b7eef2] bg-white text-[11px] font-semibold text-[#006772]"
                            >
                              Lowest total
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 font-mono">
                        {money(opt.bookingCostCents)}
                      </TableCell>
                      <TableCell className="px-6">Day {opt.etaDays}</TableCell>
                      <TableCell className="px-6 font-mono">
                        {money(opt.penaltyCents)}
                      </TableCell>
                      <TableCell className="px-6 text-right font-mono font-semibold text-[#151515]">
                        {money(opt.totalCents)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* 3. The agent investigates (shadcn Tabs + React Bits SpotlightCard) */}
      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:pl-16 sm:pr-10">
        <div className="max-w-[640px] space-y-3">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#646567]">
            <span className="size-2 rounded-full bg-[#eaa700]" />
            03 / The agent investigates
          </p>
          <h2 className="font-sora text-[30px] leading-[1.12] tracking-[-0.03em] text-[#151515] sm:text-[40px]">
            Seven MCP tools. Strict read/book separation.
          </h2>
        </div>

        <Tabs defaultValue="all" className="mt-7">
          <TabsList className="rounded-full bg-[#f5f5f5] p-1">
            <TabsTrigger value="all" className="rounded-full px-4">
              All 7 tools
            </TabsTrigger>
            <TabsTrigger value="read" className="rounded-full px-4">
              Read-only (6)
            </TabsTrigger>
            <TabsTrigger value="book" className="rounded-full px-4">
              Booking gate (1)
            </TabsTrigger>
          </TabsList>

          {(["all", "read", "book"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="mt-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {MCP_TOOLS.filter((t) => tab === "all" || t.perm === tab).map(
                  (tool) => (
                    <SpotlightCard
                      key={tool.name}
                      spotlightColor={
                        tool.perm === "book"
                          ? "rgba(243, 74, 96, 0.14)"
                          : "rgba(0, 187, 203, 0.14)"
                      }
                      className="p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-semibold text-[#151515]">
                          {tool.name}
                        </span>
                        <Badge
                          className={
                            tool.perm === "book"
                              ? "bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]"
                              : "bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]"
                          }
                        >
                          {tool.perm === "book" ? "book-only" : "read-only"}
                        </Badge>
                      </div>
                      <p className="mt-3 text-[14px] leading-[1.55] text-[#646567]">
                        {tool.note}
                      </p>
                    </SpotlightCard>
                  ),
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* 4. You approve the exact price */}
      <div className="mx-auto max-w-[1320px] px-5 pb-10 sm:pl-16 sm:pr-10">
        <Card className="rounded-[24px] border-0 bg-[#151515] p-8 text-[#f9faf5] shadow-none sm:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#a1a3a5]">
                <span className="size-2 rounded-full bg-[#01d7e4]" />
                04 / You approve the exact price
              </p>
              <h2 className="font-sora text-[28px] leading-[1.12] tracking-[-0.03em] text-white sm:text-[40px]">
                Nothing books until you sign off on the exact quote.
              </h2>
              <p className="max-w-[500px] text-[15px] leading-[1.65] text-[#b4b6b8]">
                Analysis runs with a read-only capability. Approving in the
                console issues a separate HMAC-signed booking token bound to the
                exact route, quote in cents, and run ID. Confirmations are{" "}
                <strong className="text-white">simulated</strong> with
                deterministic idempotency—no real carrier is charged.
              </p>
              <div className="pt-2">
                <Magnet>
                  <Button
                    asChild
                    size="lg"
                    className="h-11 rounded-full bg-white px-6 text-[14px] font-semibold text-[#151515] hover:bg-[#eeffff]"
                  >
                    <Link href="/console">
                      <Lock className="mr-1.5 size-4" aria-hidden="true" />
                      Open console
                      <ArrowUpRight className="ml-1 size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </Magnet>
              </div>
            </div>

            <div className="grid gap-3">
              {[
                {
                  label: "Read",
                  desc: "6 read-only MCP tools gather evidence and policy math",
                },
                {
                  label: "Gate",
                  desc: "Server verifies exact routeId & quoteCents before booking",
                },
                {
                  label: "Mock",
                  desc: "Simulated carrier returns deterministic confirmation IDs",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline gap-5 rounded-[16px] border border-white/12 bg-white/4 px-5 py-4"
                >
                  <strong className="min-w-[64px] font-sora text-[22px] font-medium text-[#01d7e4]">
                    {item.label}
                  </strong>
                  <span className="text-[14px] text-[#d6d8da]">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
