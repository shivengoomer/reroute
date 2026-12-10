"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CloudSun, ExternalLink, RefreshCw } from "lucide-react";
import { fetchShipment } from "@/frontend/saas-api";
import { SourceBadge } from "@/components/ui/source-badge";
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
type CaseTab = "facts" | "investigation" | "activity";

const STATUS_LABELS: Record<LoadedShipment["status"], string> = {
  at_risk: "At risk",
  on_time: "On time",
  booked: "Booked",
  escalated: "Escalated",
  archived: "Archived",
};

function formatCurrencyCents(cents: number): string {
  const hasFractionalDollars = cents % 100 !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasFractionalDollars ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function CaseWorkspaceView({
  shipmentId,
  initialRunId,
  autoStart,
}: {
  shipmentId: string;
  initialRunId?: string;
  autoStart?: "preview" | "live";
}) {
  const { data, isDemo, isViewer, canMutate } = useWorkspace();

  const [shipment, setShipment] = useState<LoadedShipment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<CaseTab>(
    initialRunId || autoStart ? "investigation" : "facts",
  );
  const [investigationAttempt, setInvestigationAttempt] = useState(0);
  const [requestedAutoStart, setRequestedAutoStart] = useState<
    "preview" | "live" | undefined
  >(autoStart);
  const [routeWeather, setRouteWeather] = useState<RouteWeatherResult | null>(
    null,
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/weather", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: RouteWeatherResult | null) => {
        if (!controller.signal.aborted && payload) {
          setRouteWeather(payload);
        }
      })
      .catch(() => {
        /* Weather signal is advisory only; never fail the case view. */
      });
    return () => controller.abort();
  }, [shipmentId]);


  useEffect(() => {
    const controller = new AbortController();
    fetchShipment(shipmentId, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) {
          return;
        }
        setShipment(loaded);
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

  const handleInvestigate = useCallback((mode: "preview" | "live") => {
    setInvestigationAttempt((n) => n + 1);
    setRequestedAutoStart(mode);
    setActiveTab("investigation");
  }, []);

  const contextMatch = data?.shipments.find((item) => item.id === shipmentId);
  const contextIsCurrent = contextMatch && (!shipment || contextMatch.version > shipment.version || (contextMatch.version === shipment.version && contextMatch.workflowRevision >= shipment.workflowRevision && contextMatch.updatedAt >= shipment.updatedAt));
  const activeCase = contextIsCurrent ? contextMatch : shipment;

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

  if (error && !shipment) {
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

  const sourceLabel =
    activeCase.source === "example" ? "Example case" : "Workspace case";
  const workspaceLabel = isDemo ? "Workspace" : "Private workspace";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 rounded-[4px] text-sm font-medium text-[#111111] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Recovery cases
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="border-[#e6e6e6] bg-white font-normal text-[#555555]"
          >
            {sourceLabel}
          </Badge>
          <Badge
            variant="outline"
            className="border-[#e6e6e6] bg-white font-normal text-[#555555]"
          >
            {workspaceLabel}
          </Badge>
          <Badge
            variant="secondary"
            className="border border-[#e6e6e6] bg-[#F0EDE8] text-[#111111]"
          >
            {STATUS_LABELS[activeCase.status]}
          </Badge>
        </div>
      </div>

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

      <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#555555]">
                {activeCase.customerName} · Revision {activeCase.version}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#111111]">
                {activeCase.reference}
              </h1>
              <CardDescription className="mt-1 text-sm text-[#454245]">
                {activeCase.origin} → {activeCase.destination}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-[#e6e6e6] bg-[#F7F5F2] font-normal text-[#555555]"
              >
                Simulated bookings · Draft notices only
              </Badge>
              {canMutate && activeCase.status !== "booked" && activeCase.status !== "archived" && !activeCase.workflow.closure && <Button asChild variant="outline" size="sm"><Link href={`/shipments/${encodeURIComponent(activeCase.id)}/edit`}>Edit facts</Link></Button>}
              {isViewer && !canMutate ? (
                <Badge
                  variant="outline"
                  className="border-[#e6e6e6] bg-white font-normal text-[#555555]"
                >
                  Viewer access (read-only)
                </Badge>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 border-t border-[#e6e6e6] pt-4 lg:grid-cols-4">
          <div>
            <p className="text-xs text-[#555555]">Deadline</p>
            <p className="mt-0.5 text-sm font-medium text-[#111111] tabular-nums">
              {activeCase.deadlineDays} days
            </p>
          </div>
          <div>
            <p className="text-xs text-[#555555]">Current ETA</p>
            <p className="mt-0.5 text-sm font-medium text-[#111111] tabular-nums">
              {activeCase.currentEtaDays} days
            </p>
          </div>
          <div>
            <p className="text-xs text-[#555555]">Budget cap</p>
            <p className="mt-0.5 text-sm font-medium text-[#111111] tabular-nums">
              {formatCurrencyCents(activeCase.budgetCapCents)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#555555]">SLA penalty / day</p>
            <p className="mt-0.5 text-sm font-medium text-[#111111] tabular-nums">
              {formatCurrencyCents(activeCase.penaltyPerDayCents)}
            </p>
          </div>
        </CardContent>
      </Card>

      <CaseWorkflowPanel
        shipmentId={activeCase.id}
        onChanged={handleCaseChanged}
        onInvestigate={handleInvestigate}
      />

      {routeWeather ? (
        <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <CloudSun className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
              <div>
                <CardTitle className="text-sm font-semibold text-[#111111]">
                  Route signals · {routeWeather.corridor}
                </CardTitle>
                <CardDescription className="text-xs text-[#555555]">
                  Evidence only (excluded from server cost and policy math)
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#555555]">
              <SourceBadge
                kind={
                  routeWeather.sourceKind ??
                  (routeWeather.source === "open-meteo" ? "live" : "fixture")
                }
                cachedMinutesAgo={routeWeather.cachedMinutesAgo}
              />
              <span>{new Date(routeWeather.fetched_at).toLocaleTimeString()}</span>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 border-t border-[#e6e6e6] pt-4 sm:grid-cols-3">
            {routeWeather.waypoints.map((wp) => (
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

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (
            value === "facts" ||
            value === "investigation" ||
            value === "activity"
          ) {
            setActiveTab(value);
          }
        }}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="bg-white border border-[#e6e6e6]">
            <TabsTrigger
              value="facts"
              className="data-[state=active]:bg-[#F0EDE8] data-[state=active]:text-[#111111]"
            >
              Facts
            </TabsTrigger>
            <TabsTrigger
              value="investigation"
              className="data-[state=active]:bg-[#F0EDE8] data-[state=active]:text-[#111111]"
            >
              Investigation
            </TabsTrigger>
            <TabsTrigger
              value="activity"
              className="data-[state=active]:bg-[#F0EDE8] data-[state=active]:text-[#111111]"
            >
              Activity
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#555555]">
            {activeCase.latestRunId ? (
              <Link
                href={`/runs/${activeCase.latestRunId}`}
                className="inline-flex items-center gap-1 font-medium text-[#111111] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
              >
                Latest run
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : null}
            <Link
              href="/history"
              className="inline-flex items-center gap-1 font-medium text-[#111111] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
            >
              Workspace history
            </Link>
          </div>
        </div>

        <TabsContent value="facts" className="mt-0">
          <ShipmentDetailView shipmentId={activeCase.id} embedded />
        </TabsContent>

        <TabsContent
          value="investigation"
          forceMount
          className={activeTab === "investigation" ? "mt-0" : "hidden"}
        >
          <Workspace
            key={`${activeCase.id}:${investigationAttempt}`}
            initialScenarioId={activeCase.id}
            initialRunId={requestedAutoStart ? undefined : initialRunId ?? activeCase.latestRunId ?? undefined}
            autoStart={requestedAutoStart}
            embedded
          />
        </TabsContent>

        <TabsContent value="activity" className="mt-0 space-y-4">
          <CaseActivity shipmentId={activeCase.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
