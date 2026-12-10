"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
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
    label: "Start route comparison",
    hint: "Facts verified; ready to investigate",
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
  const { data, isDemo } = useWorkspace();
  const items = (data?.shipments ?? [])
    .map((s) => {
      const run = data?.runs.find((r) => r.id === s.latestRunId);
      const stage = workflowStage(s, run);
      return { s, run, stage, ...copy[stage] };
    })
    .filter((i) => !["closed", "archived"].includes(i.stage))
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);
  return (
    <Card className="gap-2">
      <CardHeader>
        <CardTitle>What needs you next</CardTitle>
        <CardDescription>
          The workflow prepares the next step. You verify the important
          decisions.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
              className="group flex items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="text-xs text-muted-foreground">
                  {i.s.reference}
                  {isDemo ? " · Example" : ""}
                </p>
                <p className="mt-1 text-sm font-semibold">{i.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{i.hint}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            </Link>
          ))}
          {!items.length && (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto size-7 text-primary" />
              <p className="mt-3 text-sm">No case is waiting on you.</p>
              <Link
                href="/intake"
                className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
              >
                Prepare a new shipment
              </Link>
            </div>
          )}
        </div>
        {items.length > 0 && (
          <Link
            href="/intake"
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Import a carrier document
            <ArrowRight className="size-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
