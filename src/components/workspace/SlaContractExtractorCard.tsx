"use client";

import { toast } from "sonner";
import * as React from "react";
import { Check, FileText, Loader2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { INDIAN_CONTRACT_SAMPLES } from "@/data/indian-sample-cases";
import type { ValidatedSlaContract } from "@/lib/sla-contract";

interface EditableTerms {
  penaltyPerDayUsd: string;
  graceDays: string;
  penaltyCapUsd: string;
  deadlineDay: string;
}

export function SlaContractExtractorCard({
  onConfirmTerms,
}: {
  onConfirmTerms?: (terms: {
    penaltyPerDayCents: number;
    graceDays: number;
    penaltyCapCents: number | null;
    deadlineDays: number;
  }) => void;
}) {
  const [contractText, setContractText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ValidatedSlaContract | null>(null);
  const [confirmedFields, setConfirmedFields] = React.useState<
    Record<string, boolean>
  >({});
  const [edits, setEdits] = React.useState<EditableTerms>({
    penaltyPerDayUsd: "",
    graceDays: "",
    penaltyCapUsd: "",
    deadlineDay: "",
  });

  async function handleExtract() {
    if (contractText.trim().length < 10) {
      setError("Paste at least 10 characters of SLA contract text.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/contracts/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractText, mode: "ai" }),
      });
      const payload = (await res.json()) as ValidatedSlaContract & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Extraction failed.");
      }
      setResult(payload);
      toast.success("Contract extraction complete. Review the suggested terms.");
      setEdits({
        penaltyPerDayUsd:
          payload.penalty_per_day.valueCents !== null
            ? String(payload.penalty_per_day.valueCents / 100)
            : "",
        graceDays:
          payload.grace_days.valueDays !== null
            ? String(payload.grace_days.valueDays)
            : "0",
        penaltyCapUsd:
          payload.penalty_cap.valueCents !== null
            ? String(payload.penalty_cap.valueCents / 100)
            : "",
        deadlineDay:
          payload.deadline_day.valueDays !== null
            ? String(payload.deadline_day.valueDays)
            : "",
      });
      setConfirmedFields({
        penalty_per_day: payload.penalty_per_day.status === "verified",
        grace_days: payload.grace_days.status === "verified",
        penalty_cap: payload.penalty_cap.status === "verified",
        deadline_day: payload.deadline_day.status === "verified",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Extraction failed.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  function handleConfirmAll() {
    const perDay = Number(edits.penaltyPerDayUsd);
    const grace = Number(edits.graceDays || "0");
    const cap = edits.penaltyCapUsd.trim() ? Number(edits.penaltyCapUsd) : null;
    const deadline = Number(edits.deadlineDay);

    if (
      !Number.isFinite(perDay) ||
      perDay < 0 ||
      !Number.isFinite(grace) ||
      grace < 0 ||
      (cap !== null && (!Number.isFinite(cap) || cap < 0)) ||
      !Number.isFinite(deadline) ||
      deadline < 0
    ) {
      setError("Enter valid non-negative numbers before confirming.");
      return;
    }

    setConfirmedFields({
      penalty_per_day: true,
      grace_days: true,
      penalty_cap: true,
      deadline_day: true,
    });

    onConfirmTerms?.({
      penaltyPerDayCents: Math.round(perDay * 100),
      graceDays: Math.trunc(grace),
      penaltyCapCents: cap === null ? null : Math.round(cap * 100),
      deadlineDays: Math.trunc(deadline),
    });
  }

  const allConfirmed =
    confirmedFields.penalty_per_day &&
    confirmedFields.grace_days &&
    confirmedFields.penalty_cap &&
    confirmedFields.deadline_day;

  return (
    <Card className="rounded-[20px] border-black/[0.08] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
      <CardHeader className="border-b border-black/[0.06] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#185A66]" aria-hidden="true" />
            <CardTitle className="text-base font-semibold text-[#111111]">
              SLA contract extraction with cited clauses
            </CardTitle>
          </div>
          {result && (
            <Badge
              variant="outline"
              className={
                allConfirmed
                  ? "border-[#3AA6B9]/40 bg-[#3AA6B9]/12 text-[#185A66]"
                  : "border-[#E5A93C]/40 bg-[#E5A93C]/12 text-[#8A5200]"
              }
            >
              {allConfirmed ? "Clauses confirmed" : "needs_confirmation"}
            </Badge>
          )}
        </div>
        <CardDescription className="text-xs text-[#555555]">
          Paste carrier SLA contract text. Every extracted number is checked
          verbatim against the source; unverified or low-confidence fields
          require human confirmation before rerouting.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#555555]">
            Load sample contract:
          </span>
          {INDIAN_CONTRACT_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setContractText(sample.text);
                setError(null);
              }}
              className="clay-pill-light px-3 py-1 text-xs font-medium transition-transform hover:-translate-y-0.5"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <Textarea
          value={contractText}
          onChange={(e) => setContractText(e.target.value)}
          rows={4}
          placeholder="Paste SLA contract text (e.g. Delivery SLA requires arrival by Day 5. A 1-day grace period applies. Late penalty is $1,500 per day, capped at $2,000...)"
          aria-label="Paste SLA contract text"
          className="rounded-[12px] border-black/[0.1] bg-[#FAF9F7] text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            disabled={busy}
            onClick={() => void handleExtract()}
            className="rounded-full bg-[#111111] px-5 text-sm font-medium text-white hover:bg-black"
          >
            {busy ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Extracting clauses...
              </>
            ) : (
              "Extract SLA clauses"
            )}
          </Button>
          {result && (
            <span className="font-mono text-xs text-[#555555]">
              mode: {result.sourceMode}
            </span>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-[#E5484D]/35 bg-[#E5484D]/[0.06] px-3.5 py-2 text-xs text-[#9F1D22]">
            {error}
          </p>
        )}

        {result?.injectionDetected && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-dashed border-[#E5484D] bg-[#E5484D]/[0.06] p-3 text-xs text-[#9F1D22]"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Prompt-injection clause quarantined
              </p>
              <p className="mt-0.5 font-mono">
                {result.quarantinedClauses.join(" | ")}
              </p>
            </div>
          </div>
        )}

        {result && (
          <div className="divide-y divide-black/[0.06] rounded-[16px] border border-black/[0.08]">
            {[
              {
                key: "penalty_per_day",
                label: "Penalty per day (USD)",
                field: result.penalty_per_day,
                value: edits.penaltyPerDayUsd,
                onChange: (v: string) =>
                  setEdits((prev) => ({ ...prev, penaltyPerDayUsd: v })),
              },
              {
                key: "grace_days",
                label: "Grace period (days)",
                field: result.grace_days,
                value: edits.graceDays,
                onChange: (v: string) =>
                  setEdits((prev) => ({ ...prev, graceDays: v })),
              },
              {
                key: "penalty_cap",
                label: "Penalty cap (USD, blank if uncapped)",
                field: result.penalty_cap,
                value: edits.penaltyCapUsd,
                onChange: (v: string) =>
                  setEdits((prev) => ({ ...prev, penaltyCapUsd: v })),
              },
              {
                key: "deadline_day",
                label: "SLA deadline (day)",
                field: result.deadline_day,
                value: edits.deadlineDay,
                onChange: (v: string) =>
                  setEdits((prev) => ({ ...prev, deadlineDay: v })),
              },
            ].map((row) => {
              const isConfirmed = confirmedFields[row.key];
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12 md:items-center"
                >
                  <div className="space-y-1 md:col-span-4">
                    <label className="block text-xs font-semibold text-[#111111]">
                      {row.label}
                    </label>
                    <Input
                      value={row.value}
                      onChange={(e) => {
                        row.onChange(e.target.value);
                        setConfirmedFields((prev) => ({
                          ...prev,
                          [row.key]: false,
                        }));
                      }}
                      className="h-9 font-mono text-sm"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="font-mono text-xs text-[#555555]"
                      >
                        confidence: {row.field.confidence}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          isConfirmed
                            ? "border-[#3AA6B9]/40 bg-[#3AA6B9]/12 text-[#185A66]"
                            : "border-[#E5A93C]/40 bg-[#E5A93C]/12 text-[#8A5200]"
                        }
                      >
                        {isConfirmed ? "verified" : "needs_confirmation"}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-[#555555]">
                      {row.field.quote
                        ? `"${row.field.quote}"`
                        : row.field.reason ?? "No verbatim citation matched."}
                    </p>
                  </div>

                  <div className="flex justify-end md:col-span-2">
                    <Button
                      type="button"
                      variant={isConfirmed ? "outline" : "default"}
                      size="sm"
                      onClick={() =>
                        setConfirmedFields((prev) => ({
                          ...prev,
                          [row.key]: true,
                        }))
                      }
                      className={
                        isConfirmed
                          ? "rounded-full border-[#3AA6B9]/40 text-[#185A66]"
                          : "rounded-full bg-[#111111] text-white"
                      }
                    >
                      <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      {isConfirmed ? "Confirmed" : "Confirm"}
                    </Button>
                  </div>
                </div>
              );
            })}

            {result.exclusions.length > 0 && (
              <div className="space-y-1.5 p-4">
                <p className="text-xs font-semibold text-[#111111]">
                  Exclusions ({result.exclusions.length})
                </p>
                {result.exclusions.map((ex, i) => (
                  <p key={i} className="font-mono text-xs text-[#555555]">
                    • &ldquo;{ex.quote || ex.clause}&rdquo; ({ex.confidence})
                  </p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F7] px-4 py-3">
              <span className="text-xs text-[#555555]">
                {allConfirmed
                  ? "All SLA terms confirmed for policy calculation."
                  : "Confirm or edit all flagged fields before rerouting."}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmAll}
                className="rounded-full bg-[#111111] px-4 text-xs font-medium text-white hover:bg-black"
              >
                Confirm &amp; apply to case
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
