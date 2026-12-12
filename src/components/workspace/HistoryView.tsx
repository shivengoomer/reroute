"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, ClipboardCheck, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  const { data, loading, error, reload, canMutate } = useWorkspace();

  const closedCases = (data?.shipments ?? []).filter((shipment) =>
    Boolean(shipment.workflow?.closure),
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            History
          </h1>
          <p className="mt-1 text-sm text-[#555555]">
            Find a closed case, review a past investigation, or check who changed a workspace record.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cases"
            className="inline-flex items-center rounded-full border border-[#e6e6e6] bg-[#F0EDE8] px-3 py-2 text-sm font-medium text-[#111111] hover:bg-[#E5E2DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            Recovery cases
          </Link>
          {canMutate && <Link
            href="/intake"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3 py-2 text-sm font-medium text-white hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New recovery case
          </Link>}
        </div>
      </header>

      <section aria-labelledby="closed-outcomes-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="closed-outcomes-heading"
            className="text-base font-semibold text-[#111111]"
          >
            Completed case outcomes
          </h2>
          {data ? (
            <span className="text-xs text-[#555555] tabular-nums">
              {closedCases.length} verified
            </span>
          ) : null}
        </div>

        {error && !data ? (
          <Card className="rounded-[16px] border-[#e6e6e6] bg-white shadow-none">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-2 text-sm text-[#111111]">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[#111111]"
                  aria-hidden="true"
                />
                <span>Could not load history: {error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void reload()}
                className="border-[#e6e6e6] bg-[#F0EDE8] text-[#111111] hover:bg-[#E5E2DC]"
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
              <div className="flex items-center gap-2 text-sm text-[#111111]">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[#111111]"
                  aria-hidden="true"
                />
                <span>Could not refresh workspace history: {error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void reload()}
                className="border-[#e6e6e6] bg-[#F0EDE8] text-[#111111] hover:bg-[#E5E2DC]"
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
          <Card className="rounded-[18px] border border-dashed border-[#dedad2] bg-white/85 shadow-none">
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex items-start gap-3.5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#e6e4e0] bg-[#faf8f4] text-[#524e49]">
                  <ClipboardCheck className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    No verified case outcomes yet
                  </h3>
                  <p className="mt-1 max-w-xl text-[13.5px] leading-relaxed text-[#555555]">
                    Completed outcomes appear here once a hold, escalation, or simulated booking is verified inside a case.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-4">
                <Link
                  href="/cases"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2ded7] bg-white px-4 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#f7f5f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                >
                  <span>Open recovery cases</span>
                  <ArrowRight className="size-3.5 text-[#696969]" aria-hidden="true" />
                </Link>
                <Link
                  href="/intake"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2a2a2a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Create recovery case</span>
                </Link>
              </div>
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
                          className="inline-flex items-center gap-1 text-sm font-semibold text-[#111111] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
                        >
                          <span>{shipment.reference}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <Badge
                          variant="secondary"
                          className="border border-[#e6e6e6] bg-[#F0EDE8] text-[#111111] capitalize"
                        >
                          {formatDisposition(closure.disposition)}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#555555]">
                        {shipment.origin} → {shipment.destination}
                      </p>
                      {closure.note ? (
                        <p className="text-sm text-[#111111]">{closure.note}</p>
                      ) : (
                        <p className="text-sm text-[#555555]">
                          No closure note recorded.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e6e6e6] pt-2.5 text-xs text-[#555555]">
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
            className="data-[state=active]:bg-[#F0EDE8] data-[state=active]:text-[#111111]"
          >
            Investigation attempts
          </TabsTrigger>
          <TabsTrigger
            value="audit"
            className="data-[state=active]:bg-[#F0EDE8] data-[state=active]:text-[#111111]"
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
