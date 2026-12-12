"use client";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { practiceCaseFor } from "@/data/practice-cases";
import { workflowStage } from "@/lib/workflow-state";
import { useWorkspace } from "./WorkspaceProvider";
const copy = {
  verify_facts: {
    label: "Verify shipment facts",
    hint: "Your review unlocks the comparison",
    order: 1,
  },
  needs_input: {
    label: "Answer a clarification",
    hint: "Recovery is paused for your input",
    order: 0,
  },
  ready: {
    label: "Compare delivery options",
    hint: "Compare the saved quotes against waiting for the current shipment",
    order: 5,
  },
  running: {
    label: "Follow analysis progress",
    hint: "Agent investigation in progress",
    order: 6,
  },
  awaiting_approval: {
    label: "Approve the exact quote",
    hint: "No booking has been made yet",
    order: 2,
  },
  review_decision: {
    label: "Verify decision & close",
    hint: "Record the hold or escalation handoff",
    order: 4,
  },
  verify_outcome: {
    label: "Verify booking receipt",
    hint: "Human outcome review is still required",
    order: 3,
  },
  closed: {
    label: "Case closed",
    hint: "Human verification recorded",
    order: 9,
  },
  archived: { label: "Archived", hint: "", order: 10 },
};
export function RecoveryQueue() {
  const { data, canMutate, user } = useWorkspace();
  const canApprove = hasWorkspacePermission(user?.role, "approve");
  const items = (data?.shipments ?? [])
    .map((s) => {
      const run = data?.runs.find((r) => r.id === s.latestRunId);
      const stage = workflowStage(s, run);
      const action = copy[stage];
      if (stage === "awaiting_approval" && canApprove) {
        return { s, run, stage, order: -1, ...(
          s.caseStatus === "APPROVED"
            ? { label: "Resume simulated booking", hint: "Manager approval is recorded" }
            : { label: "Review submitted quote", hint: "Check the price and arrival before deciding" }
        ) };
      }
      return { s, run, stage, ...action };
    })
    .filter((item) => canMutate && !["closed", "archived", "running"].includes(item.stage) && (item.stage !== "awaiting_approval" || canApprove))
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);
  return (
    <Card className="gap-0 rounded-2xl border-[#e6e4e1] bg-white py-0 shadow-none">
      <CardHeader className="border-b border-[#e6e4e1] px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold text-[#22211f]">Cases needing my action</h2>
        <CardDescription>
          {canApprove
            ? "Review submitted quotes first, then follow up on open cases."
            : "Verify facts, compare quotes, and submit eligible proposals for approval."}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 pb-4 sm:px-5">
        <div className="divide-y">
          {items.map((i) => (
            <Link
              key={i.s.id}
              href={
                i.stage === "ready"
                  ? `/cases/${encodeURIComponent(i.s.id)}`
                  : i.stage === "awaiting_approval" && i.run
                    ? `/cases/${encodeURIComponent(i.s.id)}?run=${encodeURIComponent(i.run.id)}`
                    : `/cases/${encodeURIComponent(i.s.id)}`
              }
              className="group flex items-center justify-between gap-3 rounded-sm py-3.5 hover:text-[#0068c7] focus-visible:outline-2 focus-visible:outline-ring"
            >
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p className="text-xs text-muted-foreground">
                  {i.s.reference}{practiceCaseFor(i.s.id) ? " · Practice case" : ""} · {i.s.origin} → {i.s.destination}
                </p>
                <p className="mt-1 text-sm font-semibold">{i.s.caseStatus === "DECIDED" && i.run?.decision === "recommend_reroute" && i.run.mode === "live" ? "Send proposal to manager" : i.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{i.hint}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-[#0068c7] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
            </Link>
          ))}
          {!items.length && (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto size-7 text-primary" />
              <p className="mt-3 text-sm">No open recovery cases need attention.</p>
              {canMutate && <Link
                href="/intake"
                className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
              >
                Start a recovery case
              </Link>}
            </div>
          )}
        </div>
        {items.length > 0 && (
          <Link
            href="/cases"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            View all recovery cases
            <ArrowRight className="size-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
