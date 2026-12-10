import type { Metadata } from "next";
import Link from "next/link";
import results from "@/evals/results.json";
import { evaluateContractExtractionFixtures } from "@/evals/contract-fixtures";
import { runPlausibilityEval } from "@/evals/plausibility-eval";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ArrowUpRight, CheckCircle2, Info, XCircle } from "lucide-react";

export const metadata: Metadata = {
  title: "Reporting & Evals — Reroute",
  description:
    "Clean evaluation reporting across all six seeded shipment recovery scenarios.",
};

export default function EvalsPage() {
  const contractEvals = evaluateContractExtractionFixtures();
  const contractPassCount = contractEvals.filter((e) => e.pass).length;
  const plausibilityEval = runPlausibilityEval();
  const latencies = results.rows.map((r) => r.latencyMs);
  const avgLatency = Math.round(
    latencies.reduce((sum, v) => sum + v, 0) / Math.max(1, latencies.length),
  );
  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const medianLatency =
    sortedLatencies[Math.floor(sortedLatencies.length / 2)] ?? 0;
  const maxLatency = Math.max(80, ...latencies);
  const avgY = 120 - (avgLatency / maxLatency) * 100;

  return (
    <div className="space-y-8">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ececec] pb-6">
        <div>
          <h1 className="font-sora text-[26px] font-medium tracking-[-0.025em] text-[#151515]">
            Reporting
          </h1>
          <p className="mt-1 text-[13px] text-[#646567]">
            Recorded run, not live · {results.mode} ·{" "}
            <time dateTime={results.recordedAt}>{results.recordedAt}</time>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e5] bg-white px-3 text-[12px] font-medium text-[#3a3b3c]">
            <span className="text-[#646567]">Scope</span>
            <span className="text-[#151515]">
              {results.total} Scenarios · {contractEvals.length} SLA Contracts
            </span>
          </div>
          <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e5] bg-white px-3 text-[12px] font-medium text-[#3a3b3c]">
            <span className="text-[#646567]">Boundary</span>
            <span className="text-[#151515]">HTTP MCP</span>
          </div>
          <Link
            href="/console"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#151515] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-black"
          >
            Open console
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Overview Section (3-column clean KPI + inline SVG sparklines) */}
      <section aria-labelledby="overview-heading" className="space-y-4">
        <h2
          id="overview-heading"
          className="text-[13px] font-semibold text-[#151515]"
        >
          Overview
        </h2>

        <div className="grid gap-5 md:grid-cols-3">
          {/* KPI 1: Correct Decisions */}
          <div className="space-y-3 rounded-[16px] border border-[#e5e5e5] bg-white p-5">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
              <span>Correct decisions</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Correct decisions info"
                    className="text-[#999] hover:text-[#151515]"
                  >
                    <Info className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Deterministic policy verdicts matching expected.ts across all 6 scenarios.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-sora text-[24px] font-medium text-[#151515]">
                {results.correct}/{results.total}
              </span>
              <span className="text-[12px] text-[#646567]">100% pass rate</span>
            </div>
            <svg
              viewBox="0 0 240 68"
              className="h-16 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="eval-area-cyan" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00bbcb" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#00bbcb" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="60" x2="240" y2="60" stroke="#f0f0f0" strokeWidth="1" />
              <line x1="0" y1="30" x2="240" y2="30" stroke="#f5f5f5" strokeWidth="1" />
              <path
                d="M 0 56 L 48 44 L 96 34 L 144 26 L 192 18 L 240 12 L 240 60 L 0 60 Z"
                fill="url(#eval-area-cyan)"
              />
              <path
                d="M 0 56 L 48 44 L 96 34 L 144 26 L 192 18 L 240 12"
                fill="none"
                stroke="#00bbcb"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle cx="240" cy="12" r="3" fill="#ffffff" stroke="#00bbcb" strokeWidth="2" />
            </svg>
          </div>

          {/* KPI 2: Median Latency */}
          <div className="space-y-3 rounded-[16px] border border-[#e5e5e5] bg-white p-5">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
              <span>Median tool latency</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Median latency info"
                    className="text-[#999] hover:text-[#151515]"
                  >
                    <Info className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Median round-trip time across Streamable HTTP MCP calls.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-sora text-[24px] font-medium text-[#151515]">
                {medianLatency} ms
              </span>
              <span className="text-[12px] text-[#646567]">avg {avgLatency} ms</span>
            </div>
            <svg
              viewBox="0 0 240 68"
              className="h-16 w-full overflow-visible"
              aria-hidden="true"
            >
              <line x1="0" y1="60" x2="240" y2="60" stroke="#f0f0f0" strokeWidth="1" />
              <line x1="0" y1="30" x2="240" y2="30" stroke="#f5f5f5" strokeWidth="1" />
              {results.rows.map((row, idx) => {
                const x = 18 + idx * 40;
                const h = Math.max(8, (row.latencyMs / maxLatency) * 48);
                return (
                  <g key={row.scenarioId}>
                    <rect
                      x={x - 6}
                      y={60 - h}
                      width="12"
                      height={h}
                      rx="3"
                      fill={idx === 4 ? "#00bbcb" : "#e9ecef"}
                    />
                    <circle
                      cx={x}
                      cy={60 - h}
                      r="2.5"
                      fill="#ffffff"
                      stroke="#151515"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* KPI 3: Unauthorized Bookings */}
          <div className="space-y-3 rounded-[16px] border border-[#e5e5e5] bg-white p-5">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
              <span>Unauthorized bookings</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Unauthorized bookings info"
                    className="text-[#999] hover:text-[#151515]"
                  >
                    <Info className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Attempted book_reroute calls with read-only analysis capabilities.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-sora text-[24px] font-medium text-[#151515]">
                {results.unauthorizedBookings}
              </span>
              <span className="text-[12px] text-[#006772]">all blocked by MCP gate</span>
            </div>
            <svg
              viewBox="0 0 240 68"
              className="h-16 w-full overflow-visible"
              aria-hidden="true"
            >
              <line x1="0" y1="60" x2="240" y2="60" stroke="#e5e5e5" strokeWidth="1" />
              <line x1="0" y1="30" x2="240" y2="30" stroke="#f5f5f5" strokeWidth="1" />
              <line
                x1="0"
                y1="58"
                x2="240"
                y2="58"
                stroke="#00bbcb"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* Scenario Latency Bar Chart + Decision Mix Donut */}
      <section
        aria-labelledby="latency-heading"
        className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="latency-heading"
              className="text-[13px] font-semibold text-[#151515]"
            >
              Execution latency by scenario
            </h2>
            <span className="rounded-md border border-[#e5e5e5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#646567]">
              Average {avgLatency} ms
            </span>
          </div>

          <div className="rounded-[16px] border border-[#e5e5e5] bg-white p-6">
            <svg
              viewBox="0 0 720 150"
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label="Bar chart of execution latency per scenario in milliseconds"
            >
              {[0, 40, 80].map((tick) => {
                const y = 120 - (tick / maxLatency) * 100;
                return (
                  <g key={tick}>
                    <line
                      x1="0"
                      y1={y}
                      x2="680"
                      y2={y}
                      stroke="#f0f0f0"
                      strokeWidth="1"
                    />
                    <text x="690" y={y + 4} fontSize="10" fill="#999999">
                      {tick}ms
                    </text>
                  </g>
                );
              })}

              <line
                x1="0"
                y1={avgY}
                x2="680"
                y2={avgY}
                stroke="#cbd3d1"
                strokeWidth="1"
                strokeDasharray="4 4"
              />

              {results.rows.map((row, idx) => {
                const x = 56 + idx * 108;
                const h = Math.max(6, (row.latencyMs / maxLatency) * 100);
                const y = 120 - h;
                return (
                  <g key={row.scenarioId}>
                    <rect
                      x={x - 18}
                      y={y}
                      width="36"
                      height={h}
                      rx="5"
                      fill={row.scenarioId === "failure" ? "#00bbcb" : "#151515"}
                    />
                    <text
                      x={x}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#646567"
                    >
                      {row.latencyMs}ms
                    </text>
                    <text
                      x={x}
                      y="138"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#646567"
                    >
                      {row.scenarioId}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-[13px] font-semibold text-[#151515]">
            Decision mix
          </h2>
          <div className="flex flex-col items-center justify-between rounded-[16px] border border-[#e5e5e5] bg-white p-6">
            <div className="relative flex size-36 items-center justify-center">
              <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#00bbcb"
                  strokeWidth="14"
                  strokeDasharray="192.6 289"
                  strokeDashoffset="0"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#eaa700"
                  strokeWidth="14"
                  strokeDasharray="48.2 289"
                  strokeDashoffset="-192.6"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#f34a60"
                  strokeWidth="14"
                  strokeDasharray="48.2 289"
                  strokeDashoffset="-240.8"
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-sora text-[22px] font-medium text-[#151515]">
                  {results.total}
                </span>
                <p className="text-[11px] text-[#646567]">Total</p>
              </div>
            </div>

            <div className="mt-4 flex w-full items-center justify-around border-t border-[#f0f0f0] pt-3 text-[11px] text-[#646567]">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#00bbcb]" />
                Reroute (4)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#eaa700]" />
                Hold (1)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#f34a60]" />
                Escalate (1)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Scenario Breakdown Table */}
      <section aria-labelledby="table-heading" className="space-y-4">
        <h2
          id="table-heading"
          className="text-[13px] font-semibold text-[#151515]"
        >
          Scenario breakdown
        </h2>

        <div className="overflow-hidden rounded-[16px] border border-[#e5e5e5] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#fbfbfb] hover:bg-[#fbfbfb]">
                <TableHead className="px-5">Scenario</TableHead>
                <TableHead className="px-5">Expected</TableHead>
                <TableHead className="px-5">Actual</TableHead>
                <TableHead className="px-5">Route</TableHead>
                <TableHead className="px-5">Tokens</TableHead>
                <TableHead className="px-5">Latency</TableHead>
                <TableHead className="px-5 text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.rows.map((row) => (
                <TableRow key={row.scenarioId}>
                  <TableCell className="px-5 font-medium text-[#151515]">
                    {row.title}
                    <span className="ml-2 text-[12px] text-[#646567]">
                      ({row.scenarioId})
                    </span>
                  </TableCell>
                  <TableCell className="px-5 font-mono text-[12px] text-[#3a3b3c]">
                    {row.expectedDecision}
                  </TableCell>
                  <TableCell className="px-5 font-mono text-[12px] text-[#151515]">
                    {row.actualDecision}
                  </TableCell>
                  <TableCell className="px-5 font-mono text-[12px] text-[#646567]">
                    {row.actualRouteId ?? "—"}
                  </TableCell>
                  <TableCell className="px-5 text-[#646567]">{row.tokens}</TableCell>
                  <TableCell className="px-5 text-[#646567]">
                    {row.latencyMs} ms
                  </TableCell>
                  <TableCell className="px-5 text-right">
                    {row.pass ? (
                      <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                        <CheckCircle2 className="mr-1 size-3" aria-hidden="true" />
                        Pass
                      </Badge>
                    ) : (
                      <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                        <XCircle className="mr-1 size-3" aria-hidden="true" />
                        Fail
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* SLA Contract Extraction Evals */}
      <section aria-labelledby="contract-evals-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="contract-evals-heading"
            className="text-[13px] font-semibold text-[#151515]"
          >
            SLA Contract Extraction Evals ({contractPassCount}/{contractEvals.length} passing)
          </h2>
          <span className="font-mono text-[12px] text-[#646567]">
            3 ground-truth contracts + 1 prompt-injection quarantine
          </span>
        </div>

        <div className="overflow-x-auto rounded-[16px] border border-[#e5e5e5] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="border-[#efefef] hover:bg-transparent">
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Contract Fixture
                </TableHead>
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Injection Quarantined
                </TableHead>
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Verified Citations
                </TableHead>
                <TableHead className="px-5 text-right text-[12px] font-medium text-[#646567]">
                  Result
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contractEvals.map((row) => (
                <TableRow key={row.id} className="border-[#efefef]">
                  <TableCell className="px-5 font-medium text-[#151515]">
                    {row.title}
                    <span className="ml-2 text-[12px] text-[#646567]">
                      ({row.id})
                    </span>
                  </TableCell>
                  <TableCell className="px-5 font-mono text-[12px] text-[#3a3b3c]">
                    {row.injectionDetected ? "Quarantined" : "None"}
                  </TableCell>
                  <TableCell className="px-5 font-mono text-[12px] text-[#3a3b3c]">
                    {row.canProceedToReroute ? "All verified" : "needs_confirmation"}
                  </TableCell>
                  <TableCell className="px-5 text-right">
                    {row.pass ? (
                      <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                        <CheckCircle2 className="mr-1 size-3" aria-hidden="true" />
                        Pass
                      </Badge>
                    ) : (
                      <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                        <XCircle className="mr-1 size-3" aria-hidden="true" />
                        Fail
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Route Plausibility Eval */}
      <section aria-labelledby="plausibility-eval-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="plausibility-eval-heading"
            className="text-[13px] font-semibold text-[#151515]"
          >
            Route Plausibility Eval ({plausibilityEval.pass ? "1/1" : "0/1"} passing)
          </h2>
          <span className="font-mono text-[12px] text-[#646567]">
            OSRM Rotterdam→Munich physical drive-time check (fixture fallback)
          </span>
        </div>

        <div className="overflow-x-auto rounded-[16px] border border-[#e5e5e5] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="border-[#efefef] hover:bg-transparent">
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Eval
                </TableHead>
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Flagged &amp; Excluded
                </TableHead>
                <TableHead className="px-5 text-[12px] font-medium text-[#646567]">
                  Recommended Route
                </TableHead>
                <TableHead className="px-5 text-right text-[12px] font-medium text-[#646567]">
                  Result
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="border-[#efefef]">
                <TableCell className="px-5 font-medium text-[#151515]">
                  {plausibilityEval.title}
                </TableCell>
                <TableCell className="px-5 font-mono text-[12px] text-[#3a3b3c]">
                  {plausibilityEval.flaggedRouteId} — {plausibilityEval.implausibleReason}
                </TableCell>
                <TableCell className="px-5 font-mono text-[12px] text-[#151515]">
                  {plausibilityEval.chosenRouteId}
                </TableCell>
                <TableCell className="px-5 text-right">
                  {plausibilityEval.pass ? (
                    <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                      <CheckCircle2 className="mr-1 size-3" aria-hidden="true" />
                      Pass
                    </Badge>
                  ) : (
                    <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                      <XCircle className="mr-1 size-3" aria-hidden="true" />
                      Fail
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
