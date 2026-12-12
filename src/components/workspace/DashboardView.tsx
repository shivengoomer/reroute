"use client";

import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, CircleCheckBig, ClipboardCheck, Clock3,
  FolderOpen, History, Loader2, RefreshCw, Route, Sparkles, Wallet,
} from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCentsExact } from "@/frontend/format";
import { fetchJson } from "@/frontend/saas-api";
import { workflowStage } from "@/lib/workflow-state";
import { useWorkspace } from "./WorkspaceProvider";
import { RecoveryQueue } from "./RecoveryQueue";
import { CorridorMapCard } from "./CorridorMapCard";

const pipeline = [
  { label: "Verify facts", stages: ["verify_facts", "needs_input"], tone: "bg-[#9c78a1]" },
  { label: "Compare and decide", stages: ["ready", "running"], tone: "bg-[#6f4875]" },
  { label: "Manager approval", stages: ["awaiting_approval"], tone: "bg-[#a66331]" },
  { label: "Verify outcome", stages: ["review_decision", "verify_outcome"], tone: "bg-[#287269]" },
  { label: "Closed", stages: ["closed"], tone: "bg-[#466953]" },
];

export function DashboardView() {
  const { data, loading, error, reload, refreshing, canMutate, pendingApprovalCount } = useWorkspace();
  const [openingPractice, setOpeningPractice] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  async function openWalkthrough() {
    if (openingPractice) return;
    setOpeningPractice(true);
    setPracticeError(null);
    try {
      const { next } = await fetchJson(
        "/api/auth/demo",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start" }) },
        z.object({ next: z.string().startsWith("/cases/") }),
      );
      // Reload the workspace after the server changes the session cookie.
      window.location.href = next;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not open the walkthrough.";
      setPracticeError(message);
      toast.error(message);
      setOpeningPractice(false);
    }
  }

  if (loading && !data) return (
    <div role="status" aria-label="Loading recovery workspace" className="space-y-4">
      <Skeleton className="h-36 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-[360px] rounded-2xl" />
    </div>
  );
  if (error && !data) return (
    <Card>
      <CardContent className="space-y-3">
        <h1 className="text-xl font-semibold">Could not load shipment recovery</h1>
        <p role="alert" className="text-sm text-muted-foreground">{error}</p>
        <Button variant="outline" onClick={() => void reload()}>Retry loading workspace</Button>
      </CardContent>
    </Card>
  );

  const runs = data?.runs ?? [];
  const runById = new Map(runs.map((run) => [run.id, run]));
  const cases = (data?.shipments ?? []).flatMap((shipment) => {
    const stage = workflowStage(shipment, shipment.latestRunId ? runById.get(shipment.latestRunId) : undefined);
    return stage === "archived" ? [] : [{ shipment, stage }];
  });
  const activeCases = cases.filter(({ stage }) => stage !== "closed");
  const lateCases = activeCases.filter(({ shipment }) => shipment.currentEtaDays > shipment.deadlineDays);
  const approvalRuns = new Set(cases.filter(({ shipment }) =>
    shipment.caseStatus === "APPROVED" || shipment.caseStatus === "BOOKED",
  ).map(({ shipment }) => shipment.latestRunId));
  const savingsCents = runs.reduce((sum, run) =>
    sum + (approvalRuns.has(run.id) ? (run.quoteSummary?.savingsCents ?? 0) : 0), 0);
  const summary = [
    { label: "Open cases", value: String(activeCases.length), detail: "In recovery", icon: FolderOpen, tone: "bg-[#f3e9f4] text-[#0068c7]", href: "/cases" },
    { label: "Projected late", value: String(lateCases.length), detail: "Current ETA exceeds SLA", icon: Clock3, tone: "bg-[#fcf1e4] text-[#8d4c14]" },
    { label: "Awaiting approval", value: String(pendingApprovalCount), detail: "Manager sign-off", icon: ClipboardCheck, tone: "bg-[#f0e8f5] text-[#68447a]", href: "/approvals" },
    { label: "Estimated savings", value: formatCentsExact(savingsCents), detail: "Approved reroutes vs. holding", icon: Wallet, tone: "bg-[#e9f3ee] text-[#245d4b]" },
  ];
  const recent = (data?.activity ?? []).filter((event) => event.transition).slice(0, 4);
  const shipmentById = new Map((data?.shipments ?? []).map((shipment) => [shipment.id, shipment]));

  const isManager = hasWorkspacePermission(data?.user?.role, "approve");
  const managerReview = isManager && pendingApprovalCount > 0;
  const brief = managerReview
    ? { title: "Review the pending quotes", detail: "Check the carrier, price, and ETA before approving.", href: "/approvals", label: "Open approvals" }
    : activeCases.length
      ? { title: "Pick up a recovery case", detail: "Check shipment facts, compare quotes, or follow up on a decision.", href: "#case-action-queue", label: "See my actions" }
      : { title: "Start from a carrier update", detail: "Create a case to compare alternate quotes against the cost of waiting.", href: canMutate ? "/intake" : "/cases", label: canMutate ? "Add shipment update" : "View cases" };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <header className="workbench-enter flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[#e6e4e1] pb-4">
        <div className="min-w-0">
          {data?.settings.workspaceName && <p className="mb-2 text-xs font-semibold text-[#615d59] [overflow-wrap:anywhere]">{data.settings.workspaceName}</p>}
          <h1 className="text-[clamp(1.85rem,4vw,2.75rem)] leading-none text-[#22211f]">Shipment recovery</h1>
          <p className="mt-2 text-sm text-[#615d59]">See which shipments are at risk and what you can do about them.</p>
        </div>
        <Button variant="outline" size="sm" type="button" disabled={refreshing} onClick={() => void reload()} aria-label="Refresh dashboard" className="min-h-9">
          <RefreshCw className={refreshing ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden="true" />
          Refresh
        </Button>
      </header>

      <section aria-label="What to do next" className="workbench-enter hidden flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce7f3] bg-[#f2f7fc] px-4 py-3.5 sm:flex sm:px-5" style={{ animationDelay: "35ms" }}>
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#d9e8fa] bg-white text-[#0068c7]">
            {managerReview ? <ClipboardCheck className="size-4" aria-hidden="true" /> : <Route className="size-4" aria-hidden="true" />}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#22211f]">{brief.title}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#615d59]">{brief.detail}</p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm" className="min-h-9">
          {brief.href.startsWith("#")
            ? <a href={brief.href}>{brief.label} <ArrowRight aria-hidden="true" /></a>
            : <Link href={brief.href}>{brief.label} <ArrowRight aria-hidden="true" /></Link>}
        </Button>
      </section>

      {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm">Could not refresh the workspace. <button type="button" onClick={() => void reload()} className="font-medium underline">Retry</button></p>}

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.42fr)_minmax(300px,1fr)] xl:[grid-template-areas:'metrics_metrics'_'map_queue'_'map_pipeline']">
        <div id="case-action-queue" tabIndex={-1} className="scroll-mt-20 xl:[grid-area:queue]"><RecoveryQueue /></div>
        <section aria-label="Workspace metrics" className="workbench-enter grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:[grid-area:metrics]" style={{ animationDelay: "70ms" }}>
          {summary.map(({ label, value, detail, icon: Icon, tone, href }) => {
            const content = (
              <>
                <div className="flex items-start justify-between gap-1.5">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="size-4" aria-hidden="true" /></span>
                  {href && <ArrowUpRight className="size-4 shrink-0 text-[#615d59]" aria-hidden="true" />}
                </div>
                <div className="mt-3 text-xs font-medium text-muted-foreground">{label}</div>
                <div className="mt-1 text-[clamp(1.15rem,3vw,1.85rem)] font-semibold leading-none tracking-tight tabular-nums text-[#22211f] [overflow-wrap:anywhere]">{value}</div>
                <div className="mt-2 text-[11px] leading-snug text-muted-foreground">{detail}</div>
              </>
            );
            const style = "min-w-0 rounded-xl border border-[#e6e4e1] bg-white p-3 sm:p-4";
            return href ? (
              <Link key={label} href={href} className={`${style} transition-colors hover:border-[#bad6f3] hover:bg-[#f7fbff] focus-visible:outline-2 focus-visible:outline-ring`}>{content}</Link>
            ) : <div key={label} className={style}>{content}</div>;
          })}
        </section>

        <section aria-labelledby="recovery-pipeline" className="rounded-xl border border-[#e6e4e1] bg-white p-4 sm:p-5 xl:[grid-area:pipeline]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recovery-pipeline" className="text-base font-semibold text-[#22211f]">Recovery pipeline</h2>
            <span className="text-xs text-muted-foreground">{cases.length} cases</span>
          </div>
          <dl className="mt-4 space-y-3">
            {pipeline.map(({ label, stages, tone }) => {
              const count = cases.filter(({ stage }) => stages.includes(stage)).length;
              return (
                <div key={label} className="grid grid-cols-[minmax(0,7.75rem)_minmax(0,1fr)_2rem] items-center gap-3 text-xs">
                  <dt className="font-medium">{label}</dt>
                  <dd className="col-start-3 row-start-1 text-right font-semibold tabular-nums">{count}</dd>
                  <div aria-hidden="true" className="col-start-2 row-start-1 h-2 overflow-hidden rounded-full bg-[#f2edf2]">
                    <div className={`workbench-bar h-full rounded-full ${tone}`} style={{ width: `${count / Math.max(cases.length, 1) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </dl>
          </section>
        <div className="min-w-0 xl:[grid-area:map]"><CorridorMapCard shipments={data?.shipments ?? []} /></div>
      </div>
      <section aria-labelledby="recent-case-activity" className="rounded-xl border border-[#e6e4e1] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recent-case-activity" className="text-base font-semibold text-[#22211f]">Recent case activity</h2>
            <Link href="/history" className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-[#0068c7] hover:underline focus-visible:outline-2 focus-visible:outline-ring">View history <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
          </div>
          {recent.length ? (
            <ul className="mt-2 divide-y divide-[#e6e4e1]">
              {recent.map((event) => {
                const transition = event.transition;
                const shipment = transition && shipmentById.get(transition.caseId);
                return (
                  <li key={event.id} className="flex min-w-0 gap-2.5 py-2.5 text-xs">
                    <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-[#46715b]" aria-hidden="true" />
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      {shipment && <Link href={`/cases/${encodeURIComponent(shipment.id)}`} className="font-semibold text-[#0068c7] hover:underline">{shipment.reference} · </Link>}
                      <span className="font-medium capitalize">{transition?.to.toLowerCase().replaceAll("_", " ")}</span>
                      <p className="mt-1 text-muted-foreground">{event.actor} · <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: data?.settings.timezone })}</time></p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><History className="size-4" aria-hidden="true" /> Case updates will appear as you work.</p>
          )}
      </section>

      {canMutate && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e4e1] bg-white p-4 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="size-5 shrink-0 text-[#615d59]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold">Practice the recovery workflow</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Work through a sample shipment in a separate workspace.</p>
            </div>
          </div>
          <Button variant="outline" className="rounded-full border-[#e6e4e1] text-[#0068c7]" disabled={openingPractice} onClick={() => void openWalkthrough()}>
            {openingPractice ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            {openingPractice ? "Opening walkthrough…" : "Try a walkthrough as analyst"}
          </Button>
          {practiceError && <p role="alert" className="w-full text-sm text-destructive">{practiceError}</p>}
        </section>
      )}
    </div>
  );
}
