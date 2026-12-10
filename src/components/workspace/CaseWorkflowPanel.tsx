"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Loader2,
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
  CardTitle,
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
import { formatCentsExact } from "@/frontend/format";
const stageLabels: Record<WorkflowResponse["stage"], string> = {
  verify_facts: "Verify the shipment facts",
  needs_input: "This case needs your input",
  ready: "Ready for recovery analysis",
  running: "The recovery agent is investigating",
  review_decision: "Review the decision and record the outcome",
  awaiting_approval: "Review the exact route and price",
  verify_outcome: "Verify the booking confirmation",
  closed: "Case closed after human verification",
  archived: "Case archived",
};
export function CaseWorkflowPanel({
  shipmentId,
  onChanged,
  onInvestigate,
}: {
  shipmentId: string;
  onChanged?: () => void;
  onInvestigate?: (mode: "preview" | "live") => void;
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
  async function act(payload: Record<string, unknown>, compare = false) {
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
      if (compare) {
        if (onInvestigate) onInvestigate("preview");
        else router.push(`/cases/${encodeURIComponent(shipmentId)}?auto=preview`);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not complete this checkpoint.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!flow)
    return (
      <Card>
        <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
          {error ? (
            <span role="alert">{error}</span>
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
  const step = ["closed", "verify_outcome", "review_decision"].includes(stage)
    ? 4 : stage === "awaiting_approval" ? 3
    : run?.decision && run.status !== "running" ? 2
    : ["ready", "running"].includes(stage) ? 1 : 0;
  const approvalSkipped = run?.decision === "hold" || run?.decision === "escalate";
  const disposition = run?.booking
    ? "booking_verified"
    : run?.decision === "hold"
      ? "held"
      : "escalated";
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            {stageLabels[stage]}
          </CardTitle>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs text-primary">
            {stage === "closed"
              ? "Verified outcome"
              : isDemo
                ? "Imported record"
                : "Human checkpoints"}
          </span>
        </div>
        <CardDescription>
          Source facts → investigation → exact-quote approval → outcome
          verification. Booking is simulated; closing a case does not assert
          delivery.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ol
          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          aria-label="Recovery workflow"
        >
          {[
            "Facts",
            "Investigation",
            "Decision",
            "Approval",
            "Outcome",
          ].map((label, i) => (
            <li
              key={label}
              aria-current={step === i ? "step" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${i === step ? "bg-secondary font-semibold text-primary" : "bg-muted/50 text-muted-foreground"}`}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]">
                {i === 3 && approvalSkipped ? "—" : i < step || stage === "closed" ? <Check className="size-3" /> : i + 1}
              </span>
              {label}{i === 3 && approvalSkipped ? " · Not needed" : ""}
            </li>
          ))}
        </ol>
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
            <p className="text-sm text-muted-foreground">
              Review the shipment details below before confirming this exact
              revision. Editing any facts resets verification and invalidates
              older proposals.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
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
                    label: `Budget ${formatCentsExact(shipment.budgetCapCents)} and penalty ${formatCentsExact(shipment.penaltyPerDayCents)}/day`,
                  },
                  {
                    key: "quotes",
                    label: `All ${shipment.routes.length} carrier quotes, prices and ETAs match the source`,
                  },
                ] as const
              ).map((c) => (
                <label
                  key={c.key}
                  className="flex items-start gap-2 rounded-lg border p-3 text-[13px]"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-[#4a154b]"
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
            <div className="flex flex-wrap gap-2">
              <Button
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
                    true,
                  )
                }
              >
                {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
                Verify facts & compare
                <ArrowRight />
              </Button>
              <Button variant="outline" asChild>
                <Link
                  href={`/shipments/${encodeURIComponent(shipmentId)}/edit`}
                >
                  Correct shipment details
                </Link>
              </Button>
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
              Save answer & return to verification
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
        {stage === "ready" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Revision {shipment.version} verified
              {w.verifiedByName ? ` by ${w.verifiedByName}` : ""}. The next step
              compares costs and delivery times.
            </p>
            <Button onClick={() => onInvestigate ? onInvestigate("preview") : router.push(`/cases/${encodeURIComponent(shipmentId)}?auto=preview`)}>
              Compare routes <ArrowRight />
            </Button>
          </div>
        )}
        {stage === "awaiting_approval" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              A live proposal is ready. Review the exact carrier, quote, ETA and
              risks before approval.
            </p>
            {flow.nextAction && (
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
            Analysis is running. Return to the console for live progress and
            Stop.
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
                  ? `${run.booking.carrier} · ${run.booking.routeId} · ${formatCentsExact(run.booking.costCents)} · ETA day ${run.booking.etaDays}`
                  : run.proposal?.report.rationale}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {run.mode === "preview"
                  ? "This is a deterministic preview decision, not live AI."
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
                    className="mt-1 size-4 accent-[#4a154b]"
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
              Verification note / escalation handoff
            </label>
            <Textarea
              id={`resolution-${shipmentId}`}
              value={text}
              maxLength={1200}
              onChange={(e) => setText(e.target.value)}
              disabled={busy || !canMutate}
              placeholder="What did you verify, and what needs follow-up?"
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
              Verify outcome & close case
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
