"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Plus, RefreshCw } from "lucide-react";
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
import { ActivityView } from "./ActivityView";
import { RunsListView } from "./RunsListView";
import { useWorkspace } from "./WorkspaceProvider";

function formatTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) {
    return iso;
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(parsed));
}


function formatDisposition(value: string): string {
  return value.replaceAll("_", " ");
}

export function HistoryView() {
  const { data, loading, error, reload } = useWorkspace();

  const closedCases = (data?.shipments ?? []).filter((shipment) =>
    Boolean(shipment.workflow?.closure),
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1d1c1d]">
            History
          </h1>
          <p className="mt-1 text-sm text-[#616061]">
            Verified case outcomes, prior investigation attempts, and workspace audit events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cases"
            className="inline-flex items-center rounded-full border border-[#e6e6e6] bg-[#f9f0ff] px-3 py-2 text-sm font-medium text-[#4a154b] hover:bg-[#f0dcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
          >
            Recovery cases
          </Link>
          <Link
            href="/intake"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#4a154b] px-3 py-2 text-sm font-medium text-white hover:bg-[#3b103c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New recovery case
          </Link>
        </div>
      </header>

      <section aria-labelledby="closed-outcomes-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="closed-outcomes-heading"
            className="text-base font-semibold text-[#1d1c1d]"
          >
            Completed case outcomes
          </h2>
          {data ? (
            <span className="text-xs text-[#616061] tabular-nums">
              {closedCases.length} verified
            </span>
          ) : null}
        </div>

        {error && !data ? (
          <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-2 text-sm text-[#1d1c1d]">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[#4a154b]"
                  aria-hidden="true"
                />
                <span>Could not load history: {error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void reload()}
                className="border-[#e6e6e6] bg-[#f9f0ff] text-[#4a154b] hover:bg-[#f0dcfa]"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {error && data ? (
          <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-2 text-sm text-[#1d1c1d]">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[#4a154b]"
                  aria-hidden="true"
                />
                <span>Could not refresh workspace history: {error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void reload()}
                className="border-[#e6e6e6] bg-[#f9f0ff] text-[#4a154b] hover:bg-[#f0dcfa]"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {loading && !data ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-28 w-full rounded-[16px]" />
            <Skeleton className="h-28 w-full rounded-[16px]" />
          </div>
        ) : !error && closedCases.length === 0 ? (
          <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-[#1d1c1d]">
                No verified case outcomes yet
              </CardTitle>
              <CardDescription className="text-sm text-[#616061]">
                Completed outcomes appear here once a hold, escalation, or simulated booking is verified inside a case.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Link
                href="/cases"
                className="inline-flex items-center rounded-full border border-[#e6e6e6] bg-[#f9f0ff] px-3 py-1.5 text-xs font-medium text-[#4a154b] hover:bg-[#f0dcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
              >
                Open recovery cases
              </Link>
              <Link
                href="/intake"
                className="inline-flex items-center rounded-full border border-[#e6e6e6] bg-white px-3 py-1.5 text-xs font-medium text-[#1d1c1d] hover:bg-[#f7f4f8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
              >
                Create recovery case
              </Link>
            </CardContent>
          </Card>
        ) : closedCases.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {closedCases.map((shipment) => {
              const closure = shipment.workflow?.closure;
              if (!closure) {
                return null;
              }
              const closedTimestamp = closure.verifiedAt;
              return (
                <Card
                  key={shipment.id}
                  className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none"
                >
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/cases/${shipment.id}`}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-[#4a154b] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b]"
                        >
                          <span>{shipment.reference}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <Badge
                          variant="secondary"
                          className="border border-[#e6e6e6] bg-[#f9f0ff] text-[#4a154b] capitalize"
                        >
                          {formatDisposition(closure.disposition)}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#616061]">
                        {shipment.origin} → {shipment.destination}
                      </p>
                      {closure.note ? (
                        <p className="text-sm text-[#1d1c1d]">{closure.note}</p>
                      ) : (
                        <p className="text-sm text-[#616061]">
                          No closure note recorded.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e6e6e6] pt-2.5 text-xs text-[#616061]">
                      <span>Verified by {closure.verifiedByName}</span>
                      <time dateTime={closedTimestamp}>
                        {formatTimestamp(closedTimestamp)}
                      </time>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : null}
      </section>

      <Tabs defaultValue="attempts" className="space-y-4">
        <TabsList className="border border-[#e6e6e6] bg-white">
          <TabsTrigger
            value="attempts"
            className="data-[state=active]:bg-[#f9f0ff] data-[state=active]:text-[#4a154b]"
          >
            Investigation attempts
          </TabsTrigger>
          <TabsTrigger
            value="audit"
            className="data-[state=active]:bg-[#f9f0ff] data-[state=active]:text-[#4a154b]"
          >
            Audit trail
          </TabsTrigger>
        </TabsList>

        <TabsContent value="attempts" className="mt-0">
          <RunsListView embedded />
        </TabsContent>

        <TabsContent value="audit" className="mt-0">
          <ActivityView embedded />
        </TabsContent>
      </Tabs>
    </div>
  );
}
