"use client";

import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowRight, CloudSun, ExternalLink, FileText, History, LayoutDashboard, Pencil, RefreshCw, ScanSearch } from "lucide-react";
import { practiceCaseFor } from "@/data/practice-cases";
import { formatCurrencyCents } from "@/frontend/format";
import { fetchShipment } from "@/frontend/saas-api";
import { SourceBadge } from "@/components/ui/source-badge";
import { computeSlaPenaltyCents } from "@/lib/policy";
import { shipmentCorridor } from "@/lib/shipment-corridor";
import type { RouteWeatherResult } from "@/lib/route-weather";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CaseActivity } from "./CaseActivity";
import { CaseWorkflowPanel } from "./CaseWorkflowPanel";
import { ShipmentDetailView } from "./ShipmentDetailView";
import { Workspace } from "./Workspace";
import { useWorkspace } from "./WorkspaceProvider";

type LoadedShipment = Awaited<ReturnType<typeof fetchShipment>>;
const caseTabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "facts", label: "Facts", icon: FileText },
  { id: "investigation", label: "Investigation", icon: ScanSearch },
  { id: "activity", label: "History", icon: History },
] as const;
type CaseTab = (typeof caseTabs)[number]["id"];

const STATUS_LABELS: Record<LoadedShipment["status"], string> = {
  at_risk: "At risk",
  on_time: "On time",
  booked: "Booked",
  escalated: "Escalated",
  archived: "Archived",
};

const CASE_STATUS: Record<LoadedShipment["caseStatus"], { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "border-[#e6e4e1] bg-[#f6f5f4] text-[#615d59]" },
  VERIFIED: { label: "Verified", tone: "border-[#d9e8fa] bg-[#edf5ff] text-[#0058aa]" },
  ANALYZED: { label: "Analyzed", tone: "border-[#d9e8fa] bg-[#edf5ff] text-[#0058aa]" },
  DECIDED: { label: "Decision ready", tone: "border-[#d9e8fa] bg-[#edf5ff] text-[#0058aa]" },
  PENDING_APPROVAL: { label: "Awaiting approval", tone: "border-[#efd8b3] bg-[#fff6e5] text-[#805000]" },
  APPROVED: { label: "Approved", tone: "border-[#cde2db] bg-[#edf7f2] text-[#245d4b]" },
  REJECTED: { label: "Proposal rejected", tone: "border-[#eed6d1] bg-[#fff4f1] text-[#94351f]" },
  BOOKED: { label: "Booked", tone: "border-[#cde2db] bg-[#edf7f2] text-[#245d4b]" },
};

export function CaseWorkspaceView({
  shipmentId,
  initialRunId,
  autoStart,
  openInvestigation,
}: {
  shipmentId: string;
  initialRunId?: string;
  autoStart?: "preview" | "live";
  openInvestigation?: boolean;
}) {
  const { data, isViewer, canMutate } = useWorkspace();

  const [shipment, setShipment] = useState<LoadedShipment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<CaseTab>(
    initialRunId || autoStart || openInvestigation ? "investigation" : "overview",
  );
  const investigationHeading = useRef<HTMLHeadingElement>(null);
  const overviewPanel = useRef<HTMLDivElement>(null);
  const factsPanel = useRef<HTMLDivElement>(null);
  const historyPanel = useRef<HTMLDivElement>(null);
  const focusAfterTabChange = useRef<CaseTab | null>(openInvestigation || initialRunId ? "investigation" : null);
  const [routeWeather, setRouteWeather] = useState<{ corridor: NonNullable<ReturnType<typeof shipmentCorridor>>; weather: RouteWeatherResult } | null>(
    null,
  );



  useEffect(() => {
    const controller = new AbortController();
    fetchShipment(shipmentId, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) {
          return;
        }
        setShipment(loaded);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not load this recovery case.",
        );
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [shipmentId, reloadTick]);

  const handleRetry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  const handleCaseChanged = useCallback(() => {
    setReloadTick((prev) => prev + 1);

  }, []);

  function openTab(tab: CaseTab) {
    focusAfterTabChange.current = tab;
    setActiveTab(tab);
  }

  const contextMatch = data?.shipments.find((item) => item.id === shipmentId);
  const contextIsCurrent = contextMatch && (!shipment || contextMatch.version > shipment.version || (contextMatch.version === shipment.version && contextMatch.workflowRevision >= shipment.workflowRevision && contextMatch.updatedAt >= shipment.updatedAt));
  const activeCase = contextIsCurrent ? contextMatch : shipment;
  const inManagerReview = activeCase?.caseStatus === "PENDING_APPROVAL" || activeCase?.caseStatus === "APPROVED";

  useEffect(() => {
    if (focusAfterTabChange.current !== activeTab) return;
    const target = {
      overview: overviewPanel.current,
      facts: factsPanel.current,
      investigation: investigationHeading.current,
      activity: historyPanel.current,
    }[activeTab];
    if (target) {
      target.focus({ preventScroll: activeTab === "investigation" && inManagerReview });
      if (activeTab === "investigation" && inManagerReview) {
        target.scrollIntoView({ block: "start" });
      }
      focusAfterTabChange.current = null;
    }
  }, [activeTab, inManagerReview, loading]);

  const corridor = activeCase ? shipmentCorridor(activeCase.origin, activeCase.destination) : null;
  useEffect(() => {
    if (!corridor) return;
    const controller = new AbortController();
    void fetch(`/api/weather?corridor=${encodeURIComponent(corridor)}`, { signal: controller.signal })
      .then((res) => res.ok ? res.json() : null)
      .then((weather: RouteWeatherResult | null) => {
        if (!controller.signal.aborted && weather) setRouteWeather({ corridor, weather });
      })
      .catch(() => { /* Advisory weather must not block case work. */ });
    return () => controller.abort();
  }, [corridor]);
  const weather = routeWeather?.corridor === corridor ? routeWeather.weather : null;


  if (loading && !activeCase) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-6 w-32" />
        </div>
        <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
          <CardHeader className="space-y-3">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
        <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
          <CardContent className="p-6">
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !activeCase) {
    return (
      <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
        <CardHeader>
          <div className="flex items-center gap-2 text-[#111111]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg font-semibold text-[#111111]">
              Unable to load recovery case
            </CardTitle>
          </div>
          <CardDescription className="text-sm text-[#555555]">
            {error}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={handleRetry}
            className="bg-[#111111] text-white hover:bg-[#000000]"
          >
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#e6e6e6] bg-[#F0EDE8] px-3 py-2 text-sm font-medium text-[#111111] hover:bg-[#E5E2DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to recovery cases
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!activeCase) {
    return (
      <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-[#111111]">
            Recovery case not found
          </CardTitle>
          <CardDescription className="text-sm text-[#555555]">
            This case is unavailable in the current workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#e6e6e6] bg-[#F0EDE8] px-3 py-2 text-sm font-medium text-[#111111] hover:bg-[#E5E2DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to recovery cases
          </Link>
        </CardContent>
      </Card>
    );
  }

  const practice = practiceCaseFor(activeCase.id);
  const delayDays = Math.max(0, activeCase.currentEtaDays - activeCase.deadlineDays);
  const money = (cents: number) => formatCurrencyCents(cents, activeCase.currency);
  const deadline = activeCase.deadlineDays;
  const eta = activeCase.currentEtaDays;
  const scale = Math.max(1, deadline, eta);
  const showTransport = !(activeCase.caseStatus === "BOOKED" && activeCase.status === "booked");
  const canEdit = (activeTab !== "investigation" || !inManagerReview) && canMutate && activeCase.status !== "booked" && activeCase.status !== "archived" && !activeCase.workflow.closure;
  const caseState = CASE_STATUS[activeCase.caseStatus];
  const canOpenProposal = Boolean(activeCase.latestRunId) && activeTab !== "investigation" &&
    inManagerReview;
  const proposalAction = hasWorkspacePermission(data?.user?.role, "approve")
    ? activeCase.caseStatus === "APPROVED" ? "Resume booking" : "Review proposal"
    : "View proposal";

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <nav aria-label="Case breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
        <Link href="/cases" className="inline-flex items-center gap-2 rounded-sm font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <ArrowLeft className="size-4" aria-hidden="true" /> Recovery cases
        </Link>
      </nav>

      {error ? (
        <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2 text-sm text-[#111111]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
              <span>Could not refresh case: {error}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRetry}
              className="border-[#e6e6e6] bg-[#F0EDE8] text-[#111111] hover:bg-[#E5E2DC]"
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <header aria-labelledby="case-route" className="grid min-w-0 gap-4 rounded-xl border border-[#e6e4e1] bg-white px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6" style={{ fontFamily: '"Inter Variable", Inter, system-ui, sans-serif' }}>
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <Badge variant="outline" className={caseState.tone}>{caseState.label}</Badge>
            {(practice || activeCase.source === "example") && (
              <span className="text-[#615d59]">{practice ? "Practice case" : "Example case"}</span>
            )}
            {isViewer && !canMutate && <span className="text-[#615d59]">Read-only access</span>}
          </div>
          <h1 id="case-route" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[clamp(1.2rem,2.8vw,2rem)] leading-tight text-[#22211f] [overflow-wrap:anywhere] sm:gap-x-3">
            <span className="min-w-0">{activeCase.origin}</span>
            <span className="inline-flex items-center gap-2"><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-[#0068c7] sm:size-5" /><span className="sr-only">to</span></span>
            <span className="min-w-0">{activeCase.destination}</span>
          </h1>
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm text-[#615d59] [overflow-wrap:anywhere]">
            <span className="font-medium text-[#22211f]">{activeCase.customerName}</span>
            <span className="tabular-nums">{activeCase.reference} <span aria-hidden="true">·</span> Revision {activeCase.version}</span>
          </p>
        </div>

        {(showTransport || canOpenProposal || canEdit) && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#e6e4e1] pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
          {showTransport && <p className="flex items-center gap-1.5 text-xs text-[#615d59]">
            <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${activeCase.status === "at_risk" || activeCase.status === "escalated" ? "bg-[#a36424]" : "bg-[#78736d]"}`} />
            Transport <span className="font-semibold text-[#22211f]">{STATUS_LABELS[activeCase.status]}</span>
          </p>}
          {(canOpenProposal || canEdit) && (
            <div className="flex flex-wrap items-center gap-2">
              {canOpenProposal && <Button type="button" size="sm" className="min-h-10" onClick={() => openTab("investigation")}>
                {proposalAction} <ArrowRight aria-hidden="true" />
              </Button>}
              {canEdit && <Button asChild variant="outline" size="sm" className="min-h-10">
                <Link href={`/shipments/${encodeURIComponent(activeCase.id)}/edit`}><Pencil aria-hidden="true" /> Edit facts</Link>
              </Button>}
            </div>
          )}
        </div>}
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          const tab = caseTabs.find(({ id }) => id === value);
          if (tab) setActiveTab(tab.id);
        }}
        className="min-w-0 gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#e8e0e8]">
          <TabsList aria-label="Case sections" variant="line" className="grid h-auto w-full grid-cols-4 gap-0 p-0 sm:w-auto">
            {caseTabs.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id} className="min-h-11 min-w-0 rounded-none px-1 text-[11px] after:bottom-[-1px] after:bg-[#4a154b] data-[state=active]:text-[#4a154b] sm:px-3 sm:text-sm">
                <Icon className="max-sm:hidden" aria-hidden="true" />{label}
              </TabsTrigger>
            ))}
          </TabsList>
          {activeCase.latestRunId && (
            <Link href={`/runs/${encodeURIComponent(activeCase.latestRunId)}`} className="mb-1 inline-flex items-center gap-1.5 rounded-sm px-2 py-2 text-xs font-medium text-[#4a154b] hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              Latest run <ExternalLink className="size-3" aria-hidden="true" />
            </Link>
          )}
        </div>

        <TabsContent value="overview" forceMount className={activeTab === "overview" ? "min-w-0" : "hidden"}>
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(245px,0.50fr)]">
            <div ref={overviewPanel} tabIndex={-1} className="min-w-0 scroll-mt-24 rounded-2xl focus:outline-none">
              <CaseWorkflowPanel
                shipmentId={activeCase.id}
                onChanged={handleCaseChanged}
                onOpenInvestigation={() => openTab("investigation")}
                proposalShortcutInHeader={canOpenProposal}
                onOpenFacts={() => openTab("facts")}
                onOpenHistory={() => openTab("activity")}
              />
            </div>
            <aside aria-label="Shipment at a glance" className="min-w-0 space-y-4">
              <section aria-labelledby="delivery-window" className="rounded-2xl border border-[#e7dfe7] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="delivery-window" className="text-sm font-semibold">Delivery window</h2>
                  <Badge variant="outline" className={delayDays ? "border-[#efd8b3] bg-[#fff6e5] text-[#805000]" : "border-[#cde2db] bg-[#edf7f2] text-[#245d4b]"}>
                    {delayDays ? `${delayDays} day${delayDays === 1 ? "" : "s"} late` : "Within deadline"}
                  </Badge>
                </div>
                <dl className="mt-4 space-y-3">
                  {[
                    { label: "Promised delivery", day: deadline, tone: "bg-[#88758c]" },
                    { label: "Current ETA", day: eta, tone: delayDays ? "bg-[#aa611e]" : "bg-[#4a154b]" },
                  ].map(({ label, day, tone }) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-2 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-semibold tabular-nums">Day {day}</dd>
                      <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0ebf0]">
                        <div className={`h-full rounded-full ${tone}`} style={{ width: `${(day / scale) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </dl>
                <dl className="mt-5 space-y-3 border-t border-[#eee8ee] pt-4 text-xs">
                  {[
                    ["Expected penalty if held", money(computeSlaPenaltyCents({ ...activeCase, etaDays: eta }))],
                    ["Booking budget", money(activeCase.budgetCapCents)],
                    ["Late fee per day", money(activeCase.penaltyPerDayCents)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-2 gap-y-1">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="rounded-2xl border border-[#e7dfe7] bg-white p-4 sm:p-5">
                <h2 className="text-sm font-semibold">Carrier disruption</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{activeCase.disruptionSummary}</p>
                {practice && (
                  <details className="mt-3 border-t border-[#eee8ee] pt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[#4a154b]">Practice guidance</summary>
                    <p className="mt-2 text-sm font-medium">{practice.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{practice.tip}</p>
                  </details>
                )}
              </section>
              <p className="px-1 text-xs text-muted-foreground">Carrier bookings are simulated. Customer notices are saved as drafts.</p>
            </aside>
          </div>
        </TabsContent>

        <TabsContent ref={factsPanel} value="facts" className="min-w-0 space-y-4">
          <ShipmentDetailView shipmentId={activeCase.id} embedded />
          {weather ? (
            <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2">
                  <CloudSun className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
                  <div>
                    <CardTitle className="text-sm font-semibold text-[#111111]">
                      Route signals · {weather.corridor}
                    </CardTitle>
                    <CardDescription className="text-xs text-[#555555]">
                      Evidence only (excluded from server cost and policy math)
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#555555]">
                  <SourceBadge
                    kind={
                      weather.sourceKind ??
                      (weather.source === "open-meteo" ? "live" : "fixture")
                    }
                    cachedMinutesAgo={weather.cachedMinutesAgo}
                  />
                  <span>{new Date(weather.fetched_at).toLocaleTimeString()}</span>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 border-t border-[#e6e6e6] pt-4 sm:grid-cols-3">
                {weather.waypoints.map((wp) => (
                  <div
                    key={wp.waypoint}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#e6e6e6] bg-[#faf9f7] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#111111]">
                        {wp.waypoint}
                      </p>
                      <p className="text-xs text-[#555555]">{wp.condition}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        wp.severity === "severe"
                          ? "border-[#E5484D]/40 bg-[#E5484D]/10 text-[#9F1D22]"
                          : wp.severity === "advisory"
                            ? "border-[#E5A93C]/40 bg-[#E5A93C]/10 text-[#8A5200]"
                            : "border-[#3AA6B9]/40 bg-[#3AA6B9]/10 text-[#185A66]"
                      }
                    >
                      {wp.severity}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent
          value="investigation"
          forceMount
          className={activeTab === "investigation" ? "mt-0" : "hidden"}
        >
          <h2 ref={investigationHeading} id="case-investigation" tabIndex={-1} className="mb-2 scroll-mt-24 text-lg font-semibold">{inManagerReview ? "Submitted proposal" : "Compare delivery options"}</h2>
          {!inManagerReview && (
            <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
              Start with the cost of waiting and the cost of each quote. AI can review the saved evidence and send an eligible reroute to a manager.
            </p>
          )}
          <Workspace
            onRecordOutcome={() => openTab("overview")}
            key={activeCase.id}
            initialScenarioId={activeCase.id}
            initialRunId={autoStart ? undefined : initialRunId ?? activeCase.latestRunId ?? undefined}
            autoStart={autoStart}
            embedded
          />
        </TabsContent>

        <TabsContent ref={historyPanel} value="activity" className="mt-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Case history</h2>
            <Button variant="ghost" size="sm" asChild><Link href="/history">Workspace history <ExternalLink aria-hidden="true" /></Link></Button>
          </div>
          <CaseActivity shipmentId={activeCase.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
