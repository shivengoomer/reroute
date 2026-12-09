"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Bot,
  Clock3,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Route,
  ShieldCheck,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  EXAMPLE_SHIPMENT_OPTIONS,
  computeHoldPenaltyCents,
  formatCentsExact,
  formatDateTime,
  type ExampleShipmentId,
} from "@/frontend/format";
import { createShipment } from "@/frontend/saas-api";
import { useWorkspace } from "./WorkspaceProvider";
import { MobileShipmentList } from "./MobileShipmentList";
import { RunStatusBadge, ShipmentStatusBadge, TierBadge } from "./StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ShipmentView } from "@/lib/saas-contracts";

const exposure = (s: ShipmentView) =>
  computeHoldPenaltyCents(
    s.currentEtaDays,
    s.deadlineDays,
    s.penaltyPerDayCents,
  );
const chartConfig = {
  penalty: { label: "Cost of staying (USD)", color: "#4a154b" },
};

export function DashboardView() {
  const { data, loading, error, isDemo, canMutate, reload } = useWorkspace();
  const [sampleDialogOpen, setSampleDialogOpen] = React.useState(false);
  const [addingExampleId, setAddingExampleId] =
    React.useState<ExampleShipmentId | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState("active");

  async function addExample(id: ExampleShipmentId) {
    if (!canMutate || addingExampleId) return;
    setAddingExampleId(id);
    setActionError(null);
    try {
      await createShipment({ exampleId: id });
      await reload();
      setSampleDialogOpen(false);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Unable to add example.");
    } finally {
      setAddingExampleId(null);
    }
  }

  if (loading && !data)
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading dashboard"
      >
        <div className="h-16 w-2/3 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border bg-muted/40"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border bg-muted/30" />
      </div>
    );
  if (!data)
    return (
      <Card role="alert">
        <CardHeader>
          <CardTitle>We couldn’t load your workspace</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => void reload()}>
            <RefreshCw />
            Try again
          </Button>
        </CardContent>
      </Card>
    );

  const active = data.shipments.filter((s) => s.status !== "archived");
  const risk = active
    .filter((s) => s.status === "at_risk" || s.status === "escalated")
    .sort((a, b) => exposure(b) - exposure(a));
  const open = active.filter((s) => s.status !== "booked");
  const pending = data.runs.filter(
    (r) => r.mode === "live" && r.status === "awaiting_approval",
  );
  const totalExposure = open.reduce((sum, s) => sum + exposure(s), 0);
  const booked = active.filter((s) => s.status === "booked").length;
  const rows = [...active]
    .filter(
      (s) =>
        filter === "active" ||
        (filter === "risk"
          ? s.status === "at_risk" || s.status === "escalated"
          : s.status === "on_time"),
    )
    .sort((a, b) => exposure(b) - exposure(a));
  const chartData = [...open]
    .sort((a, b) => exposure(b) - exposure(a))
    .slice(0, 6)
    .map((s) => ({ reference: s.reference, penalty: exposure(s) / 100 }));
  const first = risk[0] ?? active[0];
  const nextLink = pending[0]
    ? `/console?run=${encodeURIComponent(pending[0].id)}`
    : first
      ? `/console?scenario=${encodeURIComponent(first.id)}`
      : "/shipments/new";
  const metrics = [
    {
      label: "Active shipments",
      value: String(active.length),
      detail: isDemo ? "Seeded examples to explore" : "In your workspace",
      icon: Package,
      tone: "bg-[#f7f3f8] text-[#454245]",
      href: "/shipments",
    },
    {
      label: "Needs attention",
      value: String(risk.length),
      detail: "Delayed or awaiting escalation",
      icon: AlertTriangle,
      tone: "bg-[#fff1ec] text-[#a93210]",
      href: "/shipments",
    },
    {
      label: "Cost of staying",
      value: formatCentsExact(totalExposure).replace(/\.00$/, ""),
      detail: "Expected penalties · open shipments",
      icon: ArrowUpRight,
      tone: "bg-[#f4ede4] text-[#696969]",
      href: "#exposure",
    },
    {
      label: "Awaiting approval",
      value: String(pending.length),
      detail: `${booked} simulated ${booked === 1 ? "booking" : "bookings"} confirmed`,
      icon: ClipboardCheck,
      tone: "bg-[#f9f0ff] text-[#4a154b]",
      href: "/approvals",
    },
  ];

  return (
    <div className="space-y-8 dashboard-overview">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Workspace overview</span>
            {isDemo && (
              <span className="rounded-full bg-[#f4ede4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                Demo
              </span>
            )}
          </div>
          <h1 className="text-[30px] font-bold tracking-[-0.7px] text-[#1d1d1d] sm:text-[34px]">
            Your operations, in focus.
          </h1>
          <p className="mt-2 text-[14px] text-muted-foreground">
            {risk.length
              ? `${risk.length} shipments need attention. Here’s where to start.`
              : "Everything you need to make your next shipment decision."}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={canMutate ? "/shipments/new" : "/shipments"}>
            {canMutate ? <Plus /> : <Package />}
            {canMutate ? "Add shipment" : "All shipments"}
          </Link>
        </Button>
      </div>
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-[#fff1ec] p-4 text-sm text-destructive"
        >
          {error}
          <Button variant="outline" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-x-6 gap-y-6 border-y border-[#e6e6e6] py-6 lg:grid-cols-4">
        {metrics.map((m, i) => (
          <div
            key={m.label}
            className={`min-w-0 ${i ? "lg:border-l lg:pl-6" : ""}`}
          >
            <p className="text-[13px] font-medium text-[#696969]">{m.label}</p>
            <p className="mt-3 text-[28px] font-bold leading-none tracking-[-1px] text-[#4a154b] tabular-nums sm:text-[36px]">
              {m.value}
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-[#696969]">
              {m.detail}
            </p>
          </div>
        ))}
      </div>
      <section className="recovery-atmosphere grid gap-6 overflow-hidden rounded-2xl border border-[#eadfeb] p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-10">
        <div>
          <div className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[1px] text-[#4a154b]">
            <Bot className="size-4" />
            Your AI recovery agent
          </div>
          <h2 className="max-w-md text-[27px] font-bold leading-[1.2] tracking-[-0.6px] text-[#1d1d1d] sm:text-[32px]">
            A better decision.
            <br />A shipment back on track.
          </h2>
          <p className="mt-3 max-w-[430px] text-[14px] leading-[1.6] text-[#696969]">
            Compare the cost of a delay with the routes that could fix it. Your
            agent investigates. You make the final call.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link
                href={
                  first
                    ? `/console?scenario=${encodeURIComponent(first.id)}`
                    : "/console"
                }
              >
                Open AI Recovery
                <ArrowRight />
              </Link>
            </Button>
            <span className="text-xs text-[#696969]">
              {data.checks.find((c) => c.id === "model")?.status ===
              "not_configured"
                ? "Preview available · Live AI needs setup"
                : "Compare with AI or open a preview"}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-white/80 bg-white/90 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#696969]">
              {first ? "START WITH THIS SHIPMENT" : "YOUR FIRST RECOVERY"}
            </p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#f9f0ff]">
              <Route className="size-4 text-[#4a154b]" />
            </span>
          </div>
          {first ? (
            <>
              <div className="flex items-center gap-3">
                <p className="text-[19px] font-bold text-[#1d1d1d]">
                  {first.reference}
                </p>
                <ShipmentStatusBadge status={first.status} />
              </div>
              <p className="mt-2 text-sm text-[#696969]">
                {first.origin}
                <ArrowRight className="mx-2 inline size-3" />
                {first.destination}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-5 border-t border-[#efebef] pt-4">
                <div>
                  <p className="text-xs text-[#696969]">
                    Expected hold penalty
                  </p>
                  <p className="mt-1.5 text-[20px] font-semibold text-[#1d1d1d] tabular-nums">
                    {formatCentsExact(exposure(first))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#696969]">Delivery delay</p>
                  <p className="mt-1.5 text-[20px] font-semibold text-[#1d1d1d]">
                    {Math.max(0, first.currentEtaDays - first.deadlineDays)}{" "}
                    days
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">
                One shipment is all it takes.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#696969]">
                Add your SLA and carrier quotes to get a clear, evidence-backed
                recommendation.
              </p>
            </>
          )}
          <div className="mt-5 flex items-center gap-2 border-t border-[#efebef] pt-4 text-xs text-[#696969]">
            <ShieldCheck className="size-3.5 text-[#4a154b]" />
            Nothing is booked without your approval.
          </div>
        </div>
      </section>
      {isDemo && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed text-muted-foreground">
          <span>
            You’re exploring six seeded examples. Quotes and bookings are
            simulated.
          </span>
          <Link
            href="/auth?mode=register"
            className="font-semibold text-[#1264a3] hover:underline"
          >
            Create a private workspace{" "}
            <ArrowUpRight className="inline size-3" />
          </Link>
        </p>
      )}

      {!isDemo && active.length === 0 && (
        <Card className="border-dashed bg-[#fcfafc]">
          <CardContent className="flex flex-wrap items-center justify-between gap-5 pt-0">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border bg-white">
                <Package className="size-5 text-[#4a154b]" />
              </span>
              <div>
                <h2 className="font-sora text-lg">Start with one shipment.</h2>
                <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Add a delayed shipment and its carrier quotes, or copy an
                  example to try the complete workflow.
                </p>
              </div>
            </div>
            {canMutate && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSampleDialogOpen(true)}
                >
                  Use an example
                </Button>
                <Button asChild>
                  <Link href="/shipments/new">
                    <Plus />
                    New shipment
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
        <Card id="exposure" className="min-w-0 gap-2 scroll-mt-20">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Where delays cost the most</CardTitle>
              <CardDescription className="mt-2">
                Expected penalty if each open shipment stays on its current
                route.
              </CardDescription>
            </div>
            <span className="rounded-full border bg-[#fcfafc] px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              USD
            </span>
          </CardHeader>
          <CardContent className="min-w-0 pt-3">
            {chartData.length ? (
              <>
                <ChartContainer
                  config={chartConfig}
                  className="h-[230px] w-full aspect-auto"
                  aria-label="Expected penalty by shipment in US dollars"
                >
                  <BarChart
                    accessibilityLayer
                    data={chartData}
                    margin={{ top: 12, right: 8, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                    <XAxis
                      dataKey="reference"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={12}
                      tick={{ fontSize: 10 }}
                      interval={0}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) =>
                        Number(v) >= 1000 ? `$${Number(v) / 1000}k` : `$${v}`
                      }
                    />
                    <ChartTooltip
                      cursor={{ fill: "#f7f3f8" }}
                      content={
                        <ChartTooltipContent
                          formatter={(value) => (
                            <span className="font-medium tabular-nums">
                              {formatCentsExact(
                                Math.round(Number(value) * 100),
                              )}
                            </span>
                          )}
                        />
                      }
                    />
                    <Bar
                      dataKey="penalty"
                      fill="var(--color-penalty)"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={42}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ChartContainer>
                <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-sm bg-[#4a154b]" />
                    Top {chartData.length} open shipments
                  </span>
                  <span>Days late × daily SLA penalty</span>
                </div>
              </>
            ) : (
              <div className="flex h-[285px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center">
                <Route className="size-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  Shipment exposure will appear here.
                </p>
                <Button variant="outline" asChild>
                  <Link href="/shipments/new">
                    Add your first shipment
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="gap-0">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Your next moves</CardTitle>
              <span className="flex size-7 items-center justify-center rounded-full bg-[#f4ede4] text-xs font-semibold text-[#696969]">
                {pending.length + Math.min(risk.length, 3)}
              </span>
            </div>
            <CardDescription>
              Start with approvals, then the highest exposure.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            {pending[0] && (
              <Link
                href={`/console?run=${encodeURIComponent(pending[0].id)}`}
                className="mb-2 flex items-center gap-3 rounded-xl border border-[#bba7bc]/30 bg-[#f4ede4]/60 p-3"
              >
                <ClipboardCheck className="size-4 shrink-0 text-[#696969]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">
                    Approval ready to review
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {pending[0].shipmentReference} · exact quote inside
                  </p>
                </div>
                <ArrowRight className="size-4" />
              </Link>
            )}
            {risk.slice(0, 3).map((s) => (
              <Link
                key={s.id}
                href={`/console?scenario=${encodeURIComponent(s.id)}`}
                className="group flex items-center gap-3 border-b border-[#efebef] py-4 last:border-0"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f7f3f8]">
                  <Package className="size-4 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">
                    {s.reference}
                    <span className="ml-2 font-normal text-[#a93210]">
                      {Math.max(0, s.currentEtaDays - s.deadlineDays)}d late
                    </span>
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {s.origin} → {s.destination}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-medium tabular-nums">
                    {formatCentsExact(exposure(s))}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground group-hover:text-[#4a154b]">
                    Compare
                    <ArrowUpRight className="size-3" />
                  </span>
                </div>
              </Link>
            ))}
            {!risk.length && !pending.length && (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto size-8 text-[#4a154b]" />
                <p className="mt-3 text-sm font-medium">
                  Nothing waiting on you.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  New delayed shipments and approvals appear here.
                </p>
              </div>
            )}
          </CardContent>
          <div className="mx-6 mb-5 flex items-start gap-2 rounded-xl bg-[#f7f3f8] p-3 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#4a154b]" />
            You stay in control. Nothing is booked without your explicit
            approval.
          </div>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-4 border-b pb-5">
          <div>
            <CardTitle>Shipment watchlist</CardTitle>
            <CardDescription className="mt-2">
              Prioritized by the cost of staying on the current route.
            </CardDescription>
          </div>
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList aria-label="Filter shipment watchlist">
              <TabsTrigger value="active">All ({active.length})</TabsTrigger>
              <TabsTrigger value="risk">At risk ({risk.length})</TabsTrigger>
              <TabsTrigger value="on_time">On time</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <MobileShipmentList shipments={rows.slice(0, 6)} />
        <div className="hidden overflow-x-auto md:block">
          <Table className="min-w-[700px]">
            <TableHeader>
              <TableRow className="bg-[#fcfafc] hover:bg-[#fcfafc]">
                <TableHead className="pl-6">Shipment</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Delivery window</TableHead>
                <TableHead className="text-right">Hold penalty</TableHead>
                <TableHead className="pr-6 text-right">
                  <span className="sr-only">Action</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.slice(0, 6).map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="py-4 pl-6">
                    <Link
                      href={`/shipments/${encodeURIComponent(s.id)}`}
                      className="text-[13px] font-semibold hover:underline"
                    >
                      {s.reference}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.customerName}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-[13px]">
                      {s.origin}{" "}
                      <span className="mx-1 text-muted-foreground">→</span>{" "}
                      {s.destination}
                    </p>
                    <div className="mt-1.5">
                      <TierBadge tier={s.customerTier} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <ShipmentStatusBadge status={s.status} />
                  </TableCell>
                  <TableCell>
                    <p className="text-[13px]">ETA day {s.currentEtaDays}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Due day {s.deadlineDays}
                    </p>
                  </TableCell>
                  <TableCell className="text-right text-[13px] font-medium tabular-nums">
                    {formatCentsExact(exposure(s))}
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    <Button asChild variant="outline" size="sm">
                      <Link
                        href={
                          s.status === "booked"
                            ? `/shipments/${encodeURIComponent(s.id)}`
                            : `/console?scenario=${encodeURIComponent(s.id)}`
                        }
                      >
                        {s.status === "booked" ? "View case" : "Compare"}
                        <ArrowUpRight className="size-3" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-28 text-center text-sm text-muted-foreground"
                  >
                    {active.length
                      ? "No shipments match this view. Try the All tab."
                      : "Add a shipment to build your watchlist."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t px-6 pt-4 text-xs text-muted-foreground">
          <span>
            Showing {Math.min(rows.length, 6)} of {rows.length}{" "}
            {isDemo ? "example shipments" : "shipments"}
          </span>
          <Link
            href="/shipments"
            className="inline-flex items-center gap-1.5 font-medium text-[#1d1d1d] hover:underline"
          >
            View all shipments
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent analyses</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/runs">
                View history
                <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.runs.length ? (
              <ul className="divide-y">
                {data.runs.slice(0, 3).map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/runs/${encodeURIComponent(r.id)}`}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {r.shipmentReference}
                          <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                            {r.mode}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDateTime(r.createdAt, data.settings.timezone)}
                        </p>
                      </div>
                      <RunStatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-start gap-3 py-4">
                <Clock3 className="mt-0.5 size-5 text-muted-foreground/60" />
                <div>
                  <p className="text-sm font-medium">
                    Your first comparison starts here.
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {isDemo
                      ? "Try a preview to explore the result. Sign in to save your analyses."
                      : "Compare a shipment’s routes to create a saved analysis."}
                  </p>
                  <Link
                    href={nextLink}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  >
                    Open recovery console
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Workspace readiness</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/checks">
                View checks
                <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.checks.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 text-[13px]"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`size-1.5 rounded-full ${c.status === "pass" ? "bg-[#4a154b]" : c.status === "fail" ? "bg-[#cc4117]" : "bg-[#bba7bc]"}`}
                    />
                    {c.name}
                  </span>
                  <span
                    className={`text-xs ${c.status === "pass" ? "text-[#4a154b]" : "text-muted-foreground"}`}
                  >
                    {c.status === "pass" ? (
                      <span className="flex items-center gap-1">
                        <Check className="size-3" />
                        Ready
                      </span>
                    ) : c.status === "not_configured" ? (
                      "Setup needed"
                    ) : c.status === "warning" ? (
                      "Review needed"
                    ) : (
                      "Needs attention"
                    )}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-5 border-t pt-3 text-xs leading-relaxed text-muted-foreground">
              Checks show configuration and service status. All carrier bookings
              in this workspace are simulated.
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={sampleDialogOpen} onOpenChange={setSampleDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Choose a starting example</DialogTitle>
            <DialogDescription>
              Copy a scenario into your private workspace. You can edit its
              shipment details and quotes.
            </DialogDescription>
          </DialogHeader>
          {actionError && (
            <p role="alert" className="text-sm text-[#a93210]">
              {actionError}
            </p>
          )}
          <div className="space-y-2">
            {EXAMPLE_SHIPMENT_OPTIONS.map((e) => (
              <button
                key={e.id}
                type="button"
                disabled={addingExampleId !== null}
                onClick={() => void addExample(e.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted disabled:opacity-50"
              >
                <div>
                  <p className="text-sm font-medium">{e.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {e.summary}
                  </p>
                </div>
                {addingExampleId === e.id ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" />
                ) : (
                  <Plus className="size-4 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
