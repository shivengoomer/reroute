"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useWorkspace } from "./WorkspaceProvider";
import { fetchHealth } from "@/frontend/api";
import {
  fetchIntakes,
  fetchIntake,
  prepareIntake,
  saveIntakeDraft,
  verifyIntake,
} from "@/frontend/workflow-api";
import {
  INTAKE_FIELDS,
  type Intake,
  type IntakeValues,
} from "@/lib/intake-contracts";
import { SlaContractExtractorCard } from "./SlaContractExtractorCard";

const issueLabels: Record<string, string> = { budgetCapCents: "Booking budget (USD)", penaltyPerDayCents: "Penalty per day (USD)", cargoValueCents: "Cargo value (USD)", deadlineDays: "Delivery deadline", currentEtaDays: "Current ETA", routes: "Carrier quotes" };
export function IntakeView({ initialId }: { initialId?: string }) {
  const router = useRouter(),
    { isDemo, canMutate, loading: workspaceLoading, reload } = useWorkspace();
  const [source, setSource] = React.useState(""),
    [file, setFile] = React.useState<File | null>(null),
    [extractor, setExtractor] = React.useState<"labeled_text" | "ai">(
      "labeled_text",
    ),
    [liveReady, setLiveReady] = React.useState(false),
    [continuation, setContinuation] = React.useState<"preview" | "live">(
      "preview",
    );
  const [drafts, setDrafts] = React.useState<Intake[]>([]),
    [intake, setIntake] = React.useState<Intake | null>(null),
    [values, setValues] = React.useState<IntakeValues | null>(null),
    [dirty, setDirty] = React.useState(false),
    [confirmed, setConfirmed] = React.useState(false),
    [busy, setBusy] = React.useState<string | null>(null),
    [error, setError] = React.useState<string | null>(null);
  const abort = React.useRef<AbortController | null>(null);
  const adopt = React.useCallback((d: Intake) => {
    setIntake(d);
    setValues(d.values);
    setDirty(false);
    setConfirmed(false);
    setDrafts((old) => [d, ...old.filter((v) => v.id !== d.id)]);
    window.history.replaceState(
      null,
      "",
      `/intake?id=${encodeURIComponent(d.id)}`,
    );
  }, []);
  React.useEffect(() => {
    const controller = new AbortController();
    void fetchHealth(controller.signal)
      .then((h) => setLiveReady(h.configured))
      .catch(() => {});
    if (!workspaceLoading && !isDemo) {
      void fetchIntakes(controller.signal)
        .then((r) => setDrafts(r.intakes))
        .catch((e) => {
          if (!controller.signal.aborted)
            setError(e instanceof Error ? e.message : "Could not load drafts.");
        });
      if (initialId)
        void fetchIntake(initialId, controller.signal)
          .then((r) => adopt(r.intake))
          .catch((e) => {
            if (!controller.signal.aborted)
              setError(
                e instanceof Error ? e.message : "Could not load draft.",
              );
          });
    }
    return () => controller.abort();
  }, [workspaceLoading, isDemo, initialId, adopt]);
  React.useEffect(() => () => abort.current?.abort(), []);
  function edit(updater: (old: IntakeValues) => IntakeValues) {
    setValues((old) => (old ? updater(old) : old));
    setDirty(true);
    setConfirmed(false);
  }
  async function prepare() {
    if (busy || !canMutate) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy("prepare");
    setError(null);
    try {
      let body:
        | FormData
        | {
            sourceName: string;
            sourceText: string;
            extractor: "labeled_text" | "ai";
          };
      if (file) {
        const form = new FormData();
        form.set("file", file);
        form.set("extractor", extractor);
        body = form;
      } else
        body = {
          sourceName: "Pasted shipment source",
          sourceText: source,
          extractor,
        };
      const r = await prepareIntake(body, controller.signal);
      if (!controller.signal.aborted) adopt(r.intake);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not prepare this draft.",
        );
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(null);
      }
    }
  }
  async function save() {
    if (!intake || !values || busy) return;
    setBusy("save");
    setError(null);
    try {
      adopt((await saveIntakeDraft(intake.id, intake.version, values)).intake);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save corrections.");
    } finally {
      setBusy(null);
    }
  }
  async function verify() {
    if (!intake || dirty || !confirmed || busy) return;
    setBusy("verify");
    setError(null);
    try {
      const r = await verifyIntake(intake.id, intake.version);
      await reload();
      router.push(
        `/cases/${encodeURIComponent(r.shipment.id)}?auto=${continuation}`,
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Verification could not complete.",
      );
      setBusy(null);
    }
  }
  async function openDraft(id: string) {
    setError(null);
    try {
      adopt((await fetchIntake(id)).intake);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load draft.");
    }
  }
  const frozen =
    intake?.status === "converted" || intake?.status === "confirming";
  return (
    <div className="space-y-6">
      <header>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
          Prepare → Verify → Compare
        </p>
        <h1 className="text-[30px] font-bold">
          Turn a carrier update into a recovery case.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Import a document, resolve the missing facts, and verify the details.
          Your comparison starts after you confirm them.
        </p>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-[#fff1ec] p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {isDemo ? (
        <Card>
          <CardHeader>
            <CardTitle>Your documents belong in a private workspace.</CardTitle>
            <CardDescription>
              Sign in to save intake drafts, answer missing details, and record
              who verified the facts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/login?next=/intake">
                Sign in to prepare a case
                <ArrowRight />
              </Link>
            </Button>
            <p className="mt-4 text-xs text-muted-foreground">
              You can still explore the seeded cases in the recovery console.
            </p>
            <Button asChild variant="link" className="mt-2 px-0">
              <Link href="/console">Explore example recovery</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <SlaContractExtractorCard
            onConfirmTerms={(terms) => {
              if (values) {
                setValues({
                  ...values,
                  penaltyPerDayUsd: String(terms.penaltyPerDayCents / 100),
                  deadlineDays: String(terms.deadlineDays),
                });
                setDirty(true);
              }
            }}
          />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
            <Card>
              <CardHeader>
                <CardTitle>1. Add the source</CardTitle>
                <CardDescription>
                  Free PDF text extraction and JSON, CSV or labeled-text parsing
                  run first. AI assist is optional for incomplete sources.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="source-text" className="text-sm font-medium">
                    Shipment update or quote details
                  </label>

                </div>
                <Textarea
                  id="source-text"
                  rows={8}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  maxLength={16000}
                  disabled={!!busy || !canMutate}
                  placeholder="Paste the carrier update, SLA terms and available quotes…"
                />
                <div className="rounded-xl border border-dashed p-4">
                  <label
                    htmlFor="intake-file"
                    className="mb-2 flex items-center gap-2 text-sm font-medium"
                  >
                    <Upload className="size-4" />
                    Or upload a document
                  </label>
                  <Input
                    id="intake-file"
                    type="file"
                    accept=".pdf,.txt,.csv,.json"
                    disabled={!!busy || !canMutate}
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      setError(null);
                    }}
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    Up to 2 MB, 12 PDF pages, 16,000 text characters. Scanned
                    PDFs need OCR; paste their text or enter facts manually.
                  </p>
                  {file && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setFile(null)}
                    >
                      Clear {file.name}
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="intake-method"
                      className="mb-2 block text-xs font-medium"
                    >
                      Processing method
                    </label>
                    <NativeSelect
                      id="intake-method"
                      value={extractor}
                      disabled={!!busy || !canMutate}
                      onChange={(e) =>
                        setExtractor(
                          e.target.value === "ai" ? "ai" : "labeled_text",
                        )
                      }
                    >
                      <option value="labeled_text">Free local parser</option>
                      <option value="ai" disabled={!liveReady}>
                        Local parser + routed AI assist
                      </option>
                    </NativeSelect>
                  </div>
                  <p className="self-end text-xs leading-relaxed text-muted-foreground">
                    {liveReady
                      ? "Configured models are used only when AI assist is selected and the local parser leaves gaps."
                      : "AI routes are not enabled. Local parsing, corrections and comparisons remain available."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => void prepare()}
                    disabled={
                      !!busy ||
                      !canMutate ||
                      (!file && source.trim().length < 10)
                    }
                  >
                    {busy === "prepare" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <FileText />
                    )}
                    Prepare draft
                  </Button>
                  {busy === "prepare" && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        abort.current?.abort();
                        setBusy(null);
                      }}
                    >
                      <Square />
                      Stop
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Saved intake drafts</CardTitle>
                <CardDescription>Resume after an interruption.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {drafts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!!busy}
                      onClick={() => void openDraft(d.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent ${d.id === intake?.id ? "border-primary/30 bg-accent" : "border-border"}`}
                    >
                      <p className="truncate text-sm font-medium">
                        {d.values.reference || d.sourceName}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {d.status === "needs_input"
                          ? `${d.issues.length} facts need input`
                          : d.status === "converted"
                            ? "Verified and converted"
                            : d.status === "confirming"
                              ? "Confirmation interrupted · Resume"
                              : "Ready for human verification"}
                      </p>
                    </button>
                  ))}
                  {!drafts.length && (
                    <p className="text-sm text-muted-foreground">
                      Prepared drafts appear here.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
          {intake && values && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-3">
                  <CardTitle>2. Review and complete the facts</CardTitle>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs text-primary">
                    {intake.extractor === "ai"
                      ? `AI-assisted · ${intake.usage.model ?? "Routed model"}`
                      : "Local parser · No LLM used"}
                  </span>
                </div>
                <CardDescription>
                  {intake.status === "needs_input"
                    ? "Fill the missing or invalid facts below, then save the corrections."
                    : "Compare every value with the source before verifying."}{" "}
                  Revision {intake.version}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {intake.warnings.length > 0 && (
                  <ul className="space-y-1 rounded-xl bg-[#f4ede4] p-4 text-xs text-[#696969]">
                    {intake.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
                {intake.issues.length > 0 && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#cc4117]/20 bg-[#fff1ec] p-4"
                  >
                    <p className="text-sm font-semibold">Needs your input</p>
                    <ul className="mt-2 space-y-1 text-xs text-[#a93210]">
                      {intake.issues.map((issue, i) => (
                        <li key={i}>
                          <strong>{issueLabels[issue.field] ?? issue.field.replaceAll(/([a-z])([A-Z])/g,"$1 $2")}</strong>: {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <Accordion type="single" collapsible>
                  <AccordionItem value="source">
                    <AccordionTrigger>
                      Read the source and extraction evidence
                    </AccordionTrigger>
                    <AccordionContent>
                      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-4 text-xs leading-relaxed">
                        {intake.sourceText}
                      </pre>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {intake.evidence.map((e, i) => (
                          <div
                            key={i}
                            className="rounded-lg border p-3 text-xs"
                          >
                            <p className="font-medium">{e.field}</p>
                            <p className="mt-1 break-words text-muted-foreground">
                              {e.quote}
                            </p>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {INTAKE_FIELDS.map((f) => (
                    <div key={f.key}>
                      <label
                        htmlFor={`fact-${f.key}`}
                        className="mb-2 block text-xs font-medium"
                      >
                        {f.label}
                      </label>
                      {f.key === "customerTier" ? (
                        <NativeSelect
                          id={`fact-${f.key}`}
                          value={values[f.key]}
                          disabled={frozen || !canMutate || !!busy}
                          onChange={(e) =>
                            edit((v) => ({
                              ...v,
                              customerTier: e.target.value,
                            }))
                          }
                        >
                          <option value="">Choose tier</option>
                          <option value="standard">Standard</option>
                          <option value="priority">Priority</option>
                        </NativeSelect>
                      ) : (
                        <Input
                          id={`fact-${f.key}`}
                          value={values[f.key]}
                          disabled={frozen || !canMutate || !!busy}
                          onChange={(e) =>
                            edit((v) => ({ ...v, [f.key]: e.target.value }))
                          }
                          aria-invalid={intake.issues.some(
                            (i) => i.field === f.key,
                          )}
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Candidate carrier quotes</h3>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        frozen ||
                        !!busy ||
                        !canMutate ||
                        values.routes.length >= 8
                      }
                      onClick={() =>
                        edit((v) => ({
                          ...v,
                          routes: [
                            ...v.routes,
                            {
                              id: "",
                              carrier: "",
                              mode: "",
                              priceUsd: "",
                              etaDays: "",
                            },
                          ],
                        }))
                      }
                    >
                      <Plus />
                      Add quote
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {values.routes.map((r, index) => (
                      <div
                        key={index}
                        className="grid items-end gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1.5fr_1fr_1fr_1fr_auto]"
                      >
                        {(
                          [
                            "id",
                            "carrier",
                            "mode",
                            "priceUsd",
                            "etaDays",
                          ] as const
                        ).map((key) => (
                          <div key={key}>
                            <label
                              htmlFor={`route-${index}-${key}`}
                              className="mb-1.5 block text-xs"
                            >
                              {
                                {
                                  id: "Route ID",
                                  carrier: "Carrier",
                                  mode: "Transport mode",
                                  priceUsd: "Quote (USD)",
                                  etaDays: "ETA (days)",
                                }[key]
                              }
                            </label>
                            {key === "mode" ? (
                              <NativeSelect
                                id={`route-${index}-${key}`}
                                value={r[key]}
                                disabled={frozen || !!busy || !canMutate}
                                onChange={(e) =>
                                  edit((v) => ({
                                    ...v,
                                    routes: v.routes.map((row, j) =>
                                      j === index
                                        ? { ...row, mode: e.target.value }
                                        : row,
                                    ),
                                  }))
                                }
                              >
                                <option value="">Choose mode</option>
                                {["air", "sea", "rail", "road"].map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </NativeSelect>
                            ) : (
                              <Input
                                id={`route-${index}-${key}`}
                                value={r[key]}
                                disabled={frozen || !!busy || !canMutate}
                                onChange={(e) =>
                                  edit((v) => ({
                                    ...v,
                                    routes: v.routes.map((row, j) =>
                                      j === index
                                        ? { ...row, [key]: e.target.value }
                                        : row,
                                    ),
                                  }))
                                }
                              />
                            )}
                          </div>
                        ))}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove quote ${index + 1}`}
                          disabled={frozen || !!busy || !canMutate}
                          onClick={() =>
                            edit((v) => ({
                              ...v,
                              routes: v.routes.filter((_, j) => j !== index),
                            }))
                          }
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                    {!values.routes.length && (
                      <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                        No supported quotes were found. Add at least one
                        explicit carrier quote.
                      </p>
                    )}
                  </div>
                </div>
                {intake.status === "converted" && intake.shipmentId ? (
                  <Button asChild>
                    <Link
                      href={`/cases/${encodeURIComponent(intake.shipmentId)}`}
                    >
                      Open verified case
                      <ArrowRight />
                    </Link>
                  </Button>
                ) : (
                  <div className="space-y-4 border-t pt-5">
                    <Button
                      variant="outline"
                      onClick={() => void save()}
                      disabled={!!busy || !dirty || frozen || !canMutate}
                    >
                      <Save />
                      Save corrections
                    </Button>
                    {dirty && (
                      <p className="text-xs text-muted-foreground">
                        Save corrections before confirming the exact revision.
                      </p>
                    )}
                    <label className="flex items-start gap-3 text-sm leading-relaxed">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 accent-[#4a154b]"
                        checked={confirmed}
                        disabled={
                          dirty ||
                          !!busy ||
                          !canMutate ||
                          intake.issues.length > 0
                        }
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      <span>
                        I verified the customer, destination, deadline, budget,
                        penalties and carrier quotes against the source. Missing
                        facts have been resolved.
                      </span>
                    </label>
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label
                          htmlFor="continue-mode"
                          className="mb-2 block text-xs"
                        >
                          After verification
                        </label>
                        <NativeSelect
                          id="continue-mode"
                          value={continuation}
                          disabled={!!busy}
                          onChange={(e) =>
                            setContinuation(
                              e.target.value === "live" ? "live" : "preview",
                            )
                          }
                        >
                          <option value="preview">
                            Start a deterministic comparison
                          </option>
                          <option value="live" disabled={!liveReady}>
                            Run routed AI analysis
                          </option>
                        </NativeSelect>
                      </div>
                      <Button
                        onClick={() => void verify()}
                        disabled={
                          !confirmed ||
                          dirty ||
                          !!busy ||
                          !canMutate ||
                          intake.issues.length > 0
                        }
                      >
                        <ShieldCheck />
                        {busy === "verify"
                          ? "Confirming…"
                          : "Verify facts & compare"}
                        <ArrowRight />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      This creates one verified case and starts the chosen
                      comparison. Booking still requires a separate exact-quote
                      approval.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
