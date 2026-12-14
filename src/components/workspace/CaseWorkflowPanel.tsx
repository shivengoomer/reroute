"use client";
import { toast } from "sonner";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  CircleHelp,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useWorkspace } from "./WorkspaceProvider";
import {
  fetchCaseWorkflow,
  submitCaseCheckpoint,
} from "@/frontend/workflow-api";
import { workflowActionSchema } from "@/lib/workflow-contracts";
import type { WorkflowResponse } from "@/lib/saas-contracts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { formatCurrencyCents } from "@/frontend/format";
const stageLabels: Record<WorkflowResponse["stage"], string> = {
  verify_facts: "Verify the shipment facts",
  needs_input: "This case needs your input",
  ready: "Ready to compare delivery options",
  running: "The recovery agent is investigating",
  review_decision: "Review the decision and record the outcome",
  awaiting_approval: "Review the exact route and price",
  verify_outcome: "Verify the booking confirmation",
  closed: "Case closed after human verification",
  archived: "Case archived",
};
const stageHelp: Record<WorkflowResponse["stage"], string> = {
  verify_facts: "Confirm the facts to unlock route comparison. Changing the facts clears verification and any older proposal.",
  needs_input: "Answer the question to resume verification.",
  ready: "Compare the saved quotes using cost rules, or use AI to investigate the available evidence.",
  running: "The run may finish with a decision or pause for a question.",
  review_decision: "Review the evidence and record how the decision was handled before closing.",
  awaiting_approval: "Review the proposed carrier and exact quote before approving a simulated booking.",
  verify_outcome: "Check the simulated receipt and record any follow-up to close the case.",
  closed: "The recovery outcome was recorded. Shipment delivery is tracked separately.",
  archived: "This case is available for reference.",
};
export function CaseWorkflowPanel({
  shipmentId,
  onChanged,
  onOpenInvestigation,
  proposalShortcutInHeader = false,
  onOpenFacts,
  onOpenHistory,
}: {
  shipmentId: string;
  onChanged?: () => void;
  onOpenInvestigation?: () => void;
  proposalShortcutInHeader?: boolean;
  onOpenFacts?: () => void;
  onOpenHistory?: () => void;
}) {
  const router = useRouter(),
    { canMutate, isDemo, reload, data } = useWorkspace();
  const [flow, setFlow] = React.useState<WorkflowResponse | null>(null),
    [error, setError] = React.useState<string | null>(null),
    [busy, setBusy] = React.useState(false),
    [text, setText] = React.useState("");
  const [checks, setChecks] = React.useState({
    destination: false,
    deadline: false,
    budget: false,
    quotes: false,
    receipt: false,
    details: false,
    notice: false,
  });
  const load = React.useCallback(
    async (signal?: AbortSignal) => {
      try {
        const next = await fetchCaseWorkflow(shipmentId, signal);
        if (!signal?.aborted) {
          setFlow(next);
          setError(null);
          setChecks({
            destination: false,
            deadline: false,
            budget: false,
            quotes: false,
            receipt: false,
            details: false,
            notice: false,
          });
        }
      } catch (e) {
        if (!signal?.aborted)
          setError(
            e instanceof Error ? e.message : "Unable to load case checkpoints.",
          );
      }
    },
    [shipmentId],
  );
  React.useEffect(() => {
    const controller = new AbortController();
    void fetchCaseWorkflow(shipmentId, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) {
          setFlow(next);
          setError(null);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Unable to load case checkpoints.",
          );
      });
    const update = () => void load();
    window.addEventListener("reroute:workspace-changed", update);
    return () => {
      controller.abort();
      window.removeEventListener("reroute:workspace-changed", update);
    };
  }, [load, shipmentId]);
  React.useEffect(() => {
    const controller = new AbortController();
    void fetchCaseWorkflow(shipmentId, controller.signal).then(next => {
      if (!controller.signal.aborted) { setFlow(next); setError(null); }
    }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not refresh the case."); });
    return () => controller.abort();
  }, [shipmentId, data?.runs, data?.shipments]);
  async function act(payload: Record<string, unknown>) {
    if (!flow || busy || !canMutate) return;
    setBusy(true);
    setError(null);
    try {
      const action = workflowActionSchema.parse({
        ...payload,
        expectedVersion: flow.shipment.version,
        expectedWorkflowRevision: flow.shipment.workflowRevision,
      });
      const next = await submitCaseCheckpoint(shipmentId, action);
      setFlow(next);
      const confirmation = {
        verify: "Shipment facts verified.",
        answer: "Clarification saved.",
        ask: "Question added to the case.",
        close: "Case closed. Outcome recorded in History.",
        reopen: "Case reopened.",
      }[action.action];
      toast.success(confirmation);
      setText("");
      setChecks({
        destination: false,
        deadline: false,
        budget: false,
        quotes: false,
        receipt: false,
        details: false,
        notice: false,
      });
      await reload();
      onChanged?.();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not complete this checkpoint.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }
  if (!flow)
    return (
      <Card>
        <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
          {error ? (
            <><span role="alert">{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}><RefreshCw aria-hidden="true" /> Retry loading checkpoints</Button></>
          ) : (
            <>
              <Loader2 className="size-4 animate-spin" />
              Loading case checkpoints…
            </>
          )}
        </CardContent>
      </Card>
    );
  const { shipment, stage, run } = flow,
    w = shipment.workflow;
  const decisionReady = stage === "ready" && shipment.caseStatus === "DECIDED" && run?.decision === "recommend_reroute";
  const step = stage === "closed" || stage === "verify_outcome" ? 4
    : stage === "awaiting_approval" ? 3
    : stage === "review_decision" || decisionReady ? 2
    : stage === "ready" || stage === "running" ? 1 : 0;
  const verifiedCount = [checks.destination, checks.deadline, checks.budget, checks.quotes].filter(Boolean).length;
  const money = (cents: number) => formatCurrencyCents(cents, shipment.currency);
  const approvalSkipped = run?.decision === "hold" || run?.decision === "escalate";
  const disposition = run?.booking
    ? "booking_verified"
    : run?.decision === "hold"
      ? "held"
      : "escalated";
  return (
    <Card id="case-next-action" tabIndex={-1} className="scroll-mt-24 gap-0 overflow-hidden rounded-2xl border-[#e7dfe7] bg-white py-0 shadow-none">
      <ol aria-label="Recovery workflow" className="grid grid-cols-5 border-b border-[#eee6ed] bg-[#fcfafc] px-2 sm:px-4">
        {["Verify", "Compare", "Decide", "Approve", "Close"].map((label, index) => {
          const skipped = index === 3 && approvalSkipped;
          const completed = !skipped && (index < step || stage === "closed");
          const current = stage !== "closed" && stage !== "archived" && step === index;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-1 border-b-2 px-0.5 py-3 text-[10px] sm:flex-row sm:gap-2 sm:text-xs ${current ? "border-[#4a154b] font-semibold text-[#4a154b]" : "border-transparent font-medium text-muted-foreground"}`}>
              <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-full ${current ? "bg-[#4a154b] text-white" : completed ? "bg-[#e9f5ef] text-[#276148]" : "bg-[#f0eaf0]"}`}>
                {completed ? <Check className="size-3" /> : skipped ? "–" : index + 1}
              </span>
              <span>{label}{completed && <span className="sr-only"> complete</span>}{skipped && <span className="sr-only"> skipped</span>}</span>
            </li>
          );
        })}
      </ol>
      <CardHeader className="gap-2 px-4 pt-5 sm:px-6 sm:pt-6">
        <p className="text-xs font-semibold text-[#765479]">{stage === "closed" || stage === "archived" ? "Case outcome" : "Next action"}</p>
        <h2 className="text-xl font-semibold leading-tight tracking-[-.025em] text-[#321633] sm:text-[1.65rem]">
          {decisionReady ? "Review the proposed reroute" : stageLabels[stage]}
        </h2>
        <CardDescription className="max-w-prose">
          {decisionReady ? "Check the recommended route and send the exact quote to a manager for approval." : stageHelp[stage]}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pt-4 pb-5 sm:px-6 sm:pb-6">
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#fff1ec] p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {shipment.intakeId && (
          <Link
            href={`/intake?id=${encodeURIComponent(shipment.intakeId)}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1264a3] hover:underline"
          >
            Review the original source and extraction
            <ArrowRight className="size-3" />
          </Link>
        )}
        {isDemo && (
          <p className="text-sm text-muted-foreground">
            This example has known fixture facts. Sign in and create a private
            case to record your own verification checkpoints.
          </p>
        )}
        {stage === "verify_facts" && (
          <div className="space-y-4">
            <details className="group rounded-xl border border-[#e8deea] bg-[#fbf8fc] px-3 py-2.5">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-[#4a154b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                <FileText className="size-4" aria-hidden="true" />
                Review {shipment.routes.length} saved carrier {shipment.routes.length === 1 ? "quote" : "quotes"}
                <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <ul className="mt-3 divide-y text-sm">
                {shipment.routes.map((route) => (
                  <li key={route.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                    <span>{route.carrier} <span className="text-muted-foreground">· {route.id} · {route.mode}</span></span>
                    <span className="tabular-nums">{money(route.priceCents)} · ETA day {route.etaDays}</span>
                  </li>
                ))}
              </ul>
            </details>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">Verify against the source</span>
                <span role="status" className="tabular-nums text-muted-foreground">{verifiedCount} of 4 checked</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  {
                    key: "destination",
                    label: `Customer and destination: ${shipment.customerName} · ${shipment.destination}`,
                  },
                  {
                    key: "deadline",
                    label: `Deadline and ETA: day ${shipment.deadlineDays} / day ${shipment.currentEtaDays}`,
                  },
                  {
                    key: "budget",
                    label: `Budget ${money(shipment.budgetCapCents)} and penalty ${money(shipment.penaltyPerDayCents)}/day`,
                  },
                  {
                    key: "quotes",
                    label: `All ${shipment.routes.length} carrier quotes, prices and ETAs match the source`,
                  },
                ] as const
              ).map((c) => (
                <label
                  key={c.key}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#ede6ed] p-3 text-[13px] leading-snug transition-colors hover:bg-[#faf6fa] has-checked:border-[#cfb5d1] has-checked:bg-[#f7eef8] has-disabled:cursor-default motion-reduce:transition-none"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-[#4a154b]"
                    checked={checks[c.key]}
                    disabled={busy || !canMutate}
                    onChange={(e) =>
                      setChecks((old) => ({
                        ...old,
                        [c.key]: e.target.checked,
                      }))
                    }
                  />
                  {c.label}
                </label>
              ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button className="min-h-10 rounded-full bg-[#4a154b] px-4 text-white hover:bg-[#611f69]"
                disabled={
                  busy ||
                  !canMutate ||
                  ![
                    checks.destination,
                    checks.deadline,
                    checks.budget,
                    checks.quotes,
                  ].every(Boolean)
                }
                onClick={() =>
                  void act(
                    {
                      action: "verify",
                      checks: {
                        destination: true,
                        deadline: true,
                        budget: true,
                        quotes: true,
                      },
                    },
                  )
                }
              >
                {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
                {busy ? "Saving verification…" : "Confirm shipment facts"}
              </Button>
              {onOpenFacts ? (
                <Button variant="ghost" className="min-h-10 rounded-full text-[#4a154b]" onClick={onOpenFacts}><FileText aria-hidden="true" /> View shipment facts</Button>
              ) : (
                <Button variant="outline" asChild><Link href={`/shipments/${encodeURIComponent(shipmentId)}/edit`}>Correct shipment details</Link></Button>
              )}
            </div>
          </div>
        )}
        {stage === "needs_input" && (
          <div className="space-y-3 rounded-xl border border-primary/15 bg-secondary/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <CircleHelp className="size-4" />
              Question to resolve
            </p>
            <p className="text-sm">{w.question}</p>
            <Button asChild variant="outline" size="sm">
              <Link href={`/shipments/${encodeURIComponent(shipmentId)}/edit`}>
                Correct any affected facts
              </Link>
            </Button>
            <label
              htmlFor={`answer-${shipmentId}`}
              className="block text-xs font-medium"
            >
              Your answer and what you checked
            </label>
            <Textarea
              id={`answer-${shipmentId}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={800}
              disabled={busy || !canMutate}
            />
            <Button
              disabled={busy || !canMutate || text.trim().length < 8}
              onClick={() => void act({ action: "answer", answer: text })}
            >
              {busy ? "Saving answer…" : "Save answer and review facts"}
              <ArrowRight />
            </Button>
          </div>
        )}
        {w.answer && stage === "verify_facts" && (
          <p className="rounded-lg bg-muted p-3 text-sm">
            <strong>Clarification:</strong> {w.question}
            <br />
            <strong>Answer:</strong> {w.answer}
          </p>
        )}
        {stage === "ready" && run?.rejectionReason && (
          <p role="status" className="rounded-xl border border-[#e8deea] bg-[#fbf8fc] p-3 text-sm">
            Manager rejected the proposal. Reason: {run.rejectionReason}
          </p>
        )}
        {stage === "ready" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Revision {shipment.version} verified
              {w.verifiedByName ? ` by ${w.verifiedByName}` : ""}.
            </p>
            <Button className="min-h-10 rounded-full bg-[#4a154b] px-4 text-white hover:bg-[#611f69]" disabled={!canMutate} onClick={() => onOpenInvestigation ? onOpenInvestigation() : router.push(`/cases/${encodeURIComponent(shipmentId)}?tab=investigation#case-investigation`)}>
              {decisionReady ? "Open proposal" : "Compare delivery options"} <ArrowRight />
            </Button>
          </div>
        )}
        {stage === "awaiting_approval" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {shipment.caseStatus === "APPROVED"
                ? "Manager approval is saved. Open the exact quote to resume the simulated booking."
                : "The exact quote is saved in Approvals for a manager to review."}
            </p>
            {flow.nextAction && !proposalShortcutInHeader && (
              <Button asChild>
                <Link href={flow.nextAction.href}>
                  Review exact quote
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        )}
        {stage === "running" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Follow progress in the Investigation tab. If you started the run in this tab, use Stop there to end it.
          </p>
        )}
        {["review_decision", "verify_outcome"].includes(stage) && run && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="text-sm font-semibold">
                {run.booking
                  ? `Mock booking ${run.booking.bookingId}`
                  : run.decision === "hold"
                    ? "Decision: keep the current route"
                    : "Decision: escalate to the operations lead"}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {run.booking
                  ? `${run.booking.carrier} · ${run.booking.routeId} · ${money(run.booking.costCents)} · ETA day ${run.booking.etaDays}`
                  : run.proposal?.report.rationale}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {run.mode === "preview"
                  ? "              This decision came from a rule-based comparison."
                  : "This outcome is tied to the saved run and exact shipment revision."}
              </p>
            </div>
            {run.proposal?.report.customerNoticeDraft && (
              <Accordion type="single" collapsible>
                <AccordionItem value="notice">
                  <AccordionTrigger>
                    Review customer notice draft
                  </AccordionTrigger>
                  <AccordionContent>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {run.proposal.report.customerNoticeDraft}
                    </p>
                    <p className="mt-3 text-xs text-muted-foreground">
                      Draft only. Nothing has been sent.
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
            <div className="space-y-3">
              {(
                [
                  {
                    key: "receipt",
                    label: run.booking
                      ? "I checked the persisted booking receipt, carrier and exact amount."
                      : "I reviewed the decision and supporting evidence.",
                  },
                  {
                    key: "details",
                    label:
                      "I verified the route/hold decision and delivery deadline; unresolved risks are recorded below.",
                  },
                  {
                    key: "notice",
                    label:
                      "I reviewed the customer notice draft, or confirmed that no notice is needed. Nothing is sent automatically.",
                  },
                ] as const
              ).map((c) => (
                <label
                  key={c.key}
                  className="flex items-start gap-2 text-[13px] leading-relaxed"
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[#111111]"
                    checked={checks[c.key]}
                    disabled={busy || !canMutate}
                    onChange={(e) =>
                      setChecks((old) => ({
                        ...old,
                        [c.key]: e.target.checked,
                      }))
                    }
                  />
                  {c.label}
                </label>
              ))}
            </div>
            <label
              htmlFor={`resolution-${shipmentId}`}
              className="block text-xs font-medium"
            >
              {run.decision === "escalate" ? "Escalation handoff note" : "Outcome verification note"}
            </label>
            <Textarea
              id={`resolution-${shipmentId}`}
              value={text}
              maxLength={1200}
              onChange={(e) => setText(e.target.value)}
              disabled={busy || !canMutate}
              placeholder="Record what you checked and who will follow up, if needed."
            />
            <Button
              disabled={
                busy ||
                !canMutate ||
                text.trim().length < 10 ||
                ![checks.receipt, checks.details, checks.notice].every(Boolean)
              }
              onClick={() =>
                void act({
                  action: "close",
                  disposition,
                  note: text,
                  checks: { receipt: true, details: true, notice: true },
                })
              }
            >
              <CheckCircle2 />
              {busy ? "Closing case…" : "Verify outcome and close case"}
            </Button>
          </div>
        )}
        {stage === "closed" && w.closure && (
          <div className="space-y-3">
            <p className="text-sm font-semibold">
              {w.closure.disposition.replaceAll("_", " ")} · verified by{" "}
              {w.closure.verifiedByName}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {w.closure.note}
            </p>
            <p className="text-xs text-muted-foreground">
              Closed {new Date(w.closure.verifiedAt).toLocaleString()}.{" "}
              {w.closure.bookingId
                ? `Confirmation: ${w.closure.bookingId}.`
                : ""}{" "}
              Delivery has not been asserted.
            </p>
            {onOpenHistory && <Button variant="outline" onClick={onOpenHistory}>View case history <ArrowRight aria-hidden="true" /></Button>}
            <Accordion type="single" collapsible>
              <AccordionItem value="reopen">
                <AccordionTrigger>Reopen for follow-up</AccordionTrigger>
                <AccordionContent>
                  <label
                    htmlFor={`reopen-${shipmentId}`}
                    className="mb-2 block text-xs"
                  >
                    Reason for reopening
                  </label>
                  <Textarea
                    id={`reopen-${shipmentId}`}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={800}
                    disabled={busy || !canMutate}
                  />
                  <Button
                    variant="outline"
                    className="mt-3"
                    disabled={busy || !canMutate || text.trim().length < 8}
                    onClick={() => void act({ action: "reopen", reason: text })}
                  >
                    Reopen case
                  </Button>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        )}
        {!isDemo &&
          !["closed", "archived", "verify_outcome"].includes(stage) &&
          shipment.status !== "booked" && (
            <Accordion type="single" collapsible>
              <AccordionItem value="ask" className="border-0">
                <AccordionTrigger className="text-xs text-muted-foreground">
                  Something unclear? Request human clarification
                </AccordionTrigger>
                <AccordionContent>
                  <label
                    htmlFor={`question-${shipmentId}`}
                    className="mb-2 block text-xs"
                  >
                    What needs verification?
                  </label>
                  <Textarea
                    id={`question-${shipmentId}`}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={800}
                    disabled={busy || !canMutate}
                  />
                  <Button
                    variant="outline"
                    className="mt-3"
                    disabled={busy || !canMutate || text.trim().length < 8}
                    onClick={() => void act({ action: "ask", question: text })}
                  >
                    Pause case for input
                  </Button>
                  <p className="mt-2 text-xs text-muted-foreground">
                    This invalidates pending proposals. No booking can proceed
                    until facts are verified again.
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          )}
      </CardContent>
    </Card>
  );
}
