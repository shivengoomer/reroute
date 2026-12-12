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
import { LatencyChart } from "@/components/evals/LatencyChart";
import {
  ArrowUpRight,
  CheckCircle2,
  Info,
  ShieldCheck,
  XCircle,
  Gauge,
  Target,
  Coins,
  CircleCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Reporting & Evals — Reroute",
  description: `Clean evaluation reporting across ${results.total} seeded shipment recovery scenarios.`,
};

const DECISION_META: Record<
  string,
  { label: string; color: string; badgeClass: string; dot: string }
> = {
  recommend_reroute: {
    label: "Reroute",
    color: "#00bbcb",
    badgeClass: "bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]",
    dot: "bg-[#00bbcb]",
  },
  hold: {
    label: "Hold",
    color: "#eaa700",
    badgeClass: "bg-[#fdf6e3] text-[#8a6400] hover:bg-[#fdf6e3]",
    dot: "bg-[#eaa700]",
  },
  escalate: {
    label: "Escalate",
    color: "#f34a60",
    badgeClass: "bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]",
    dot: "bg-[#f34a60]",
  },
};

function decisionLabel(decision: string) {
  return DECISION_META[decision]?.label ?? decision;
}

function decisionColor(decision: string) {
  return DECISION_META[decision]?.color ?? "#646567";
}

function InfoTip({ label, note }: { label: string; note: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${label} info`}
          className="text-[#aaa] transition-colors hover:text-[#151515]"
        >
          <Info className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{note}</TooltipContent>
    </Tooltip>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#007277]">
      {children}
    </p>
  );
}

function SectionHeading({
  id,
  eyebrow,
  title,
  hint,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 id={id} className="text-[15px] font-semibold tracking-[-0.01em] text-[#151515]">
          {title}
        </h2>
      </div>
      {hint && <span className="text-[12px] text-[#646567]">{hint}</span>}
    </div>
  );
}

export default function EvalsPage() {
  const contractEvals = evaluateContractExtractionFixtures();
  const contractPassCount = contractEvals.filter((e) => e.pass).length;
  const plausibilityEval = runPlausibilityEval();

  const latencies = results.rows.map((r) => r.latencyMs);
  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const avgLatency = Math.round(
    latencies.reduce((sum, v) => sum + v, 0) / Math.max(1, latencies.length),
  );
  const medianLatency = sortedLatencies[Math.floor(sortedLatencies.length / 2)] ?? 0;
  const maxLatency = Math.max(1, ...latencies);
  const totalTokens = results.rows.reduce((sum, r) => sum + r.tokens, 0);
  const passRate = Math.round((results.correct / Math.max(1, results.total)) * 100);
  const unauthorized = results.unauthorizedBookings;

  const decisionCounts = new Map<string, number>();
  for (const row of results.rows) {
    decisionCounts.set(row.actualDecision, (decisionCounts.get(row.actualDecision) ?? 0) + 1);
  }
  const decisionSegments = [...decisionCounts.entries()].sort((a, b) => b[1] - a[1]);

  const C = 2 * Math.PI * 46;
  const RING_R = 46;
  const RING_C = 2 * Math.PI * RING_R;

  const donutSegments: Array<{ decision: string; count: number; seg: number; offset: number }> =
    decisionSegments.map(([decision, count], i, arr) => {
      const seg = (count / results.total) * C;
      const offset = (arr.slice(0, i).reduce((sum, [, c]) => sum + c, 0) / results.total) * C;
      return { decision, count, seg, offset };
    });

  const allPass = results.correct === results.total && contractPassCount === contractEvals.length;

  return (
    <div className="space-y-9">
      {/* Header */}
      <div className="relative overflow-hidden rounded-[20px] border border-[#e5e5e5] bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-56 w-56 rounded-full bg-[#00bbcb]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 right-10 h-40 w-72 rounded-full bg-[#eaa700]/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-5 px-6 py-6 sm:px-8">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Eyebrow>System health</Eyebrow>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  allPass
                    ? "border-[#bfe7dc] bg-[#eefbf4] text-[#0a6b47]"
                    : "border-[#f3d9a8] bg-[#fdf3e2] text-[#8a6400]"
                }`}
              >
                <span className="relative flex size-1.5">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                      allPass ? "bg-[#0a6b47]" : "bg-[#eaa700]"
                    }`}
                  />
                  <span
                    className={`relative inline-flex size-1.5 rounded-full ${
                      allPass ? "bg-[#0a6b47]" : "bg-[#eaa700]"
                    }`}
                  />
                </span>
                {allPass ? "All passing" : "Attention"}
              </span>
            </div>
            <h1 className="font-sora mt-2 text-[30px] font-medium leading-tight tracking-[-0.03em] text-[#151515]">
              Evals &amp; reporting
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-[#646567]">
              <span>{results.mode}</span>
              <span aria-hidden="true" className="text-[#c6c6c6]">·</span>
              <time dateTime={results.recordedAt} className="font-medium text-[#3a3b3c]">
                {results.recordedAt}
              </time>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e5e5e5] bg-white px-3.5 text-[12px] font-medium text-[#3a3b3c] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <span className="text-[#646567]">Scope</span>
              <span className="font-semibold text-[#151515]">
                {results.total} scenarios · {contractEvals.length} contracts · 1 plausibility
              </span>
            </div>
            <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e5e5e5] bg-white px-3.5 text-[12px] font-medium text-[#3a3b3c] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <span className="text-[#646567]">Boundary</span>
              <span className="font-semibold text-[#151515]">HTTP MCP</span>
            </div>
            <Link
              href="/checks"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#151515] px-4 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-px hover:bg-black hover:shadow-[0_4px_14px_rgba(0,0,0,0.22)]"
            >
              Run system checks
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI band */}
      <section aria-labelledby="kpi-heading" className="space-y-4">
        <SectionHeading id="kpi-heading" eyebrow="Scoreboard" title="Run overview" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: decision accuracy ring */}
          <div className="group relative overflow-hidden rounded-[18px] border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00bbcb] to-[#006772]" />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
                <Target className="size-4 text-[#00bbcb]" aria-hidden="true" />
                Accuracy
              </span>
              <InfoTip
                label="Decision accuracy"
                note={`Deterministic policy verdicts matching expected.ts across all ${results.total} scenarios.`}
              />
            </div>
            <div className="mt-4 flex items-center gap-4">
              <div className="relative">
                <svg viewBox="0 0 120 120" className="size-[68px] -rotate-90" aria-hidden="true">
                  <circle cx="60" cy="60" r={RING_R} fill="none" stroke="#f0f0f0" strokeWidth="12" />
                  <circle
                    cx="60"
                    cy="60"
                    r={RING_R}
                    fill="none"
                    stroke="#00bbcb"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${(passRate / 100) * RING_C} ${RING_C}`}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-sora text-[13px] font-semibold text-[#151515]">
                    {passRate}%
                  </span>
                </div>
              </div>
              <div>
                <p className="font-sora text-[26px] font-medium leading-none tracking-[-0.02em] text-[#151515]">
                  {results.correct}
                  <span className="text-[#9a9a9a]">/{results.total}</span>
                </p>
                <p className="mt-1.5 text-[12px] font-medium text-[#006772]">
                  {passRate}% pass rate
                </p>
              </div>
            </div>
          </div>

          {/* KPI 2: latency */}
          <div className="group relative overflow-hidden rounded-[18px] border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#151515] to-[#3a3b3c]" />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
                <Gauge className="size-4 text-[#151515]" aria-hidden="true" />
                Median latency
              </span>
              <InfoTip label="Median latency" note="Median round-trip time across Streamable HTTP MCP calls." />
            </div>
            <p className="font-sora mt-4 text-[26px] font-medium leading-none tracking-[-0.02em] text-[#151515]">
              {medianLatency}
              <span className="ml-1 text-[15px] text-[#646567]">ms</span>
            </p>
            <p className="mt-1.5 text-[12px] text-[#646567]">
              avg {avgLatency} ms · max {maxLatency} ms
            </p>
            <div className="mt-3 flex h-9 items-end gap-1.5" aria-hidden="true">
              {results.rows.map((row) => (
                <div
                  key={row.scenarioId}
                  title={`${row.scenarioId}: ${row.latencyMs}ms`}
                  className="flex-1 rounded-[3px] transition-transform hover:-translate-y-0.5"
                  style={{
                    height: `${Math.max(14, (row.latencyMs / maxLatency) * 100)}%`,
                    backgroundColor: row.latencyMs === maxLatency ? "#00bbcb" : "#e5e5e5",
                  }}
                />
              ))}
            </div>
          </div>

          {/* KPI 3: tokens */}
          <div className="group relative overflow-hidden rounded-[18px] border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#eaa700] to-[#fdf6e3]" />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
                <Coins className="size-4 text-[#eaa700]" aria-hidden="true" />
                Tokens consumed
              </span>
              <InfoTip label="Tokens" note="Total tokens across the recorded offline policy run." />
            </div>
            <p className="font-sora mt-4 text-[26px] font-medium leading-none tracking-[-0.02em] text-[#151515]">
              {totalTokens.toLocaleString()}
            </p>
            <p className="mt-1.5 text-[12px] text-[#646567]">
              {results.rows.length === 0
                ? "no scenarios"
                : `${Math.round(totalTokens / results.rows.length)} tokens per scenario`}
            </p>
            <div className="mt-3 flex h-9 items-end gap-1.5" aria-hidden="true">
              {results.rows.map((row) => (
                <div
                  key={row.scenarioId}
                  title={`${row.scenarioId}: ${row.tokens} tokens`}
                  className="flex-1 rounded-[3px]"
                  style={{
                    height: row.tokens === 0 ? "18%" : "100%",
                    backgroundColor: row.tokens === 0 ? "#efefef" : "#00bbcb",
                  }}
                />
              ))}
            </div>
          </div>

          {/* KPI 4: gate safety */}
          <div className="group relative flex flex-col overflow-hidden rounded-[18px] border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#f34a60] to-[#ffeeee]" />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#646567]">
                <ShieldCheck className="size-4 text-[#f34a60]" aria-hidden="true" />
                Safety gate
              </span>
              <InfoTip
                label="Safety gate"
                note="Attempted book_reroute calls with read-only analysis capabilities."
              />
            </div>
            <p className="font-sora mt-4 flex items-center gap-2 text-[26px] font-medium leading-none tracking-[-0.02em] text-[#151515]">
              {unauthorized}
            </p>
            <p className="mt-1.5 text-[12px] font-semibold text-[#006772]">
              unauthorized bookings blocked
            </p>
            <p className="mt-auto text-[11px] text-[#646567]">
              MCP gate held on all {results.total} scenarios
            </p>
          </div>
        </div>
      </section>

      {/* Charts row */}
      <section aria-labelledby="charts-heading" className="space-y-4">
        <SectionHeading
          id="charts-heading"
          eyebrow="Diagnostics"
          title="Latency & decision mix"
          hint={`avg ${avgLatency} ms · p50 ${medianLatency} ms`}
        />
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          {/* Latency chart */}
          <div className="rounded-[18px] border border-[#e5e5e5] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[#151515]">
                Latency by scenario
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-[#fbfbfb] px-2.5 py-1 text-[11px] font-medium text-[#646567]">
                <span className="size-1.5 rounded-full bg-[#00bbcb]" />
                avg {avgLatency} ms
              </span>
            </div>
            <LatencyChart
              rows={results.rows.map((r) => ({
                scenarioId: r.scenarioId,
                title: r.title,
                latencyMs: r.latencyMs,
              }))}
              avgLatency={avgLatency}
              maxLatency={maxLatency}
            />
          </div>

          {/* Decision mix donut */}
          <div className="flex flex-col rounded-[18px] border border-[#e5e5e5] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <h3 className="text-[14px] font-semibold text-[#151515]">Decision mix</h3>
            <div className="mt-1 flex flex-1 items-center justify-center">
              <div className="relative flex size-[168px] items-center justify-center">
                <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#f0f0f0" strokeWidth="14" />
                  {donutSegments.map(({ decision, seg, offset }) => (
                    <circle
                      key={decision}
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke={decisionColor(decision)}
                      strokeWidth="14"
                      strokeDasharray={`${seg} ${C - seg}`}
                      strokeDashoffset={-offset}
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="absolute text-center">
                  <span className="font-sora text-[26px] font-medium leading-none text-[#151515]">
                    {results.total}
                  </span>
                  <p className="mt-1 text-[11px] text-[#646567]">Total</p>
                </div>
              </div>
            </div>
            <ul className="mt-3 space-y-2.5 border-t border-[#f0f0f0] pt-4">
              {decisionSegments.map(([decision, count]) => {
                const meta = DECISION_META[decision];
                return (
                  <li key={decision} className="flex items-center gap-2.5 text-[12px]">
                    <span className="inline-flex size-2 shrink-0 rounded-full" style={{ backgroundColor: meta?.color ?? "#646567" }} />
                    <span className="w-20 truncate font-medium text-[#3a3b3c]">
                      {decisionLabel(decision)}
                    </span>
                    <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#efefef]">
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{
                          width: `${(count / results.total) * 100}%`,
                          backgroundColor: meta?.color ?? "#646567",
                        }}
                      />
                    </span>
                    <span className="w-12 text-right font-medium text-[#151515]">
                      {count} · {Math.round((count / results.total) * 100)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Scenario breakdown */}
      <section aria-labelledby="table-heading" className="space-y-4">
        <SectionHeading
          id="table-heading"
          eyebrow="Detail"
          title="Scenario breakdown"
          hint={`${results.correct}/${results.total} passing · ${unauthorized} blocked`}
        />
        <div className="overflow-x-auto rounded-[18px] border border-[#e5e5e5] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#fbfbfb]/80 hover:bg-[#fbfbfb]/80">
                <TableHead className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Scenario
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Expected
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Actual
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Route
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Tokens
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Latency
                </TableHead>
                <TableHead className="px-6 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.rows.map((row) => {
                const expectedMeta = DECISION_META[row.expectedDecision];
                const actualMeta = DECISION_META[row.actualDecision];
                return (
                  <TableRow
                    key={row.scenarioId}
                    className="border-[#f3f3f3] transition-colors hover:bg-[#fdfdfc]"
                  >
                    <TableCell className="px-6 py-4">
                      <p className="font-medium text-[#151515]">{row.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#646567]">{row.scenarioId}</p>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <Badge className={expectedMeta?.badgeClass ?? "bg-[#efefef] text-[#3a3b3c]"}>
                        <span className={`size-1.5 rounded-full ${expectedMeta?.dot ?? "bg-[#646567]"}`} />
                        {decisionLabel(row.expectedDecision)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <Badge className={actualMeta?.badgeClass ?? "bg-[#efefef] text-[#3a3b3c]"}>
                        <span className={`size-1.5 rounded-full ${actualMeta?.dot ?? "bg-[#646567]"}`} />
                        {decisionLabel(row.actualDecision)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 font-mono text-[12px] font-medium text-[#3a3b3c]">
                      {row.actualRouteId ?? "—"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-[13px] text-[#646567]">{row.tokens}</TableCell>
                    <TableCell className="px-5 py-4">
                      <span className="inline-flex items-center gap-2.5 text-[13px] text-[#3a3b3c]">
                        <span className="block h-1.5 w-[72px] overflow-hidden rounded-full bg-[#efefef]">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(8, (row.latencyMs / maxLatency) * 100)}%`,
                              backgroundColor: row.scenarioId === "failure" ? "#00bbcb" : "#151515",
                            }}
                          />
                        </span>
                        {row.latencyMs} ms
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      {row.pass ? (
                        <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          Pass
                        </Badge>
                      ) : (
                        <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                          <XCircle className="size-3" aria-hidden="true" />
                          Fail
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Contract extraction evals */}
      <section aria-labelledby="contract-evals-heading" className="space-y-4">
        <SectionHeading
          id="contract-evals-heading"
          eyebrow="Extraction"
          title="SLA contract extraction"
          hint={`${contractPassCount}/${contractEvals.length} passing · 3 ground-truth + 1 injection quarantine`}
        />
        <div className="overflow-x-auto rounded-[18px] border border-[#e5e5e5] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <Table>
            <TableHeader>
              <TableRow className="border-[#efefef] bg-[#fbfbfb]/80 hover:bg-[#fbfbfb]/80">
                <TableHead className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Contract fixture
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Injection
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Reroute gate
                </TableHead>
                <TableHead className="px-6 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Result
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contractEvals.map((row) => (
                <TableRow key={row.id} className="border-[#f3f3f3] transition-colors hover:bg-[#fdfdfc]">
                  <TableCell className="px-6 py-4">
                    <p className="font-medium text-[#151515]">{row.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#646567]">{row.id}</p>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    {row.injectionDetected ? (
                      <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                        <span className="size-1.5 rounded-full bg-[#f34a60]" />
                        Quarantined
                      </Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-[#646567]">
                        <span className="size-1.5 rounded-full bg-[#00bbcb]" />
                        None
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-[12px]">
                    {row.canProceedToReroute ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#006772]">
                        <CircleCheck className="size-3.5" aria-hidden="true" />
                        All verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#8a6400]">
                        <Info className="size-3.5" aria-hidden="true" />
                        Needs confirmation
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-4 text-right">
                    {row.pass ? (
                      <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        Pass
                      </Badge>
                    ) : (
                      <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                        <XCircle className="size-3" aria-hidden="true" />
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

      {/* Plausibility eval */}
      <section aria-labelledby="plausibility-eval-heading" className="space-y-4">
        <SectionHeading
          id="plausibility-eval-heading"
          eyebrow="Physics"
          title="Route plausibility"
          hint={`${plausibilityEval.pass ? "1/1" : "0/1"} passing · OSRM drive-time check (fixture fallback)`}
        />
        <div className="overflow-x-auto rounded-[18px] border border-[#e5e5e5] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <Table>
            <TableHeader>
              <TableRow className="border-[#efefef] bg-[#fbfbfb]/80 hover:bg-[#fbfbfb]/80">
                <TableHead className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Eval
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Flagged &amp; excluded
                </TableHead>
                <TableHead className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Recommended route
                </TableHead>
                <TableHead className="px-6 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646567]">
                  Result
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="border-[#f3f3f3] hover:bg-[#fdfdfc]">
                <TableCell className="px-6 py-4">
                  <p className="font-medium text-[#151515]">{plausibilityEval.title}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#646567]">{plausibilityEval.id}</p>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <span className="font-mono text-[12px] font-medium text-[#8e0b29]">
                    {plausibilityEval.flaggedRouteId}
                  </span>
                  {plausibilityEval.implausibleReason && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[#646567]">
                      {plausibilityEval.implausibleReason}
                    </p>
                  )}
                </TableCell>
                <TableCell className="px-5 py-4 font-mono text-[12px] font-medium text-[#151515]">
                  {plausibilityEval.chosenRouteId ?? "—"}
                </TableCell>
                <TableCell className="px-6 py-4 text-right">
                  {plausibilityEval.pass ? (
                    <Badge className="bg-[#eeffff] text-[#006772] hover:bg-[#eeffff]">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      Pass
                    </Badge>
                  ) : (
                    <Badge className="bg-[#ffeeee] text-[#8e0b29] hover:bg-[#ffeeee]">
                      <XCircle className="size-3" aria-hidden="true" />
                      Fail
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>

      <p className="border-t border-[#ececec] pt-4 text-[11px] leading-relaxed text-[#999]">
        Recorded offline-policy evaluations through real HTTP MCP. These are deterministic
        policy checks — not live model-accuracy results. Re-record with{" "}
        <code className="rounded bg-[#f5f5f5] px-1.5 py-0.5 font-mono text-[10px] text-[#3a3b3c]">
          npm run eval -- --offline
        </code>{" "}
        to refresh.
      </p>
    </div>
  );
}
