"use client";
import { LoadingPanel } from "@/components/ui/loading-screen";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Archive,
  ChevronDown,
  Check,
  CheckCircle2,
  ClipboardList,
  Cpu,
  PenLine,
  FileText,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDollarsInputFromCents } from "@/frontend/format";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  CARRIER_EMAIL_EXAMPLES,
  type Intake,
  type IntakeValues,
} from "@/lib/intake-contracts";
import { SlaContractExtractorCard } from "./SlaContractExtractorCard";

const issueLabels: Record<string, string> = { budgetCapCents: "Booking budget (USD)", penaltyPerDayCents: "Penalty per day (USD)", cargoValueCents: "Cargo value (USD)", deadlineDays: "Delivery deadline", currentEtaDays: "Current ETA", routes: "Carrier quotes" };
export function IntakeView({ initialId }: { initialId?: string }) {
  const router = useRouter(),
    { isDemo, canMutate, loading: workspaceLoading, reload } = useWorkspace();
  const [sourceMode, setSourceMode] = React.useState<"text" | "file">("text");
  const [source, setSource] = React.useState(""),
    [file, setFile] = React.useState<File | null>(null),
    [extractor, setExtractor] = React.useState<"labeled_text" | "ai">(
      "ai",
    ),
    [liveReady, setLiveReady] = React.useState(false);
  const [draftListReady, setDraftListReady] = React.useState(false);
  const [initialDraftResolved, setInitialDraftResolved] = React.useState<string>();
  const [drafts, setDrafts] = React.useState<Intake[]>([]),
    [intake, setIntake] = React.useState<Intake | null>(null),
    [values, setValues] = React.useState<IntakeValues | null>(null),
    [dirty, setDirty] = React.useState(false),
    [confirmed, setConfirmed] = React.useState(false),
    [busy, setBusy] = React.useState<string | null>(null),
    [error, setError] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const abort = React.useRef<AbortController | null>(null);
  const fileInput = React.useRef<HTMLInputElement>(null);

  function handlePickedFile(picked: File | null) {
    if (!picked) {
      setFile(null);
      return;
    }
    const ext = picked.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["pdf", "txt", "csv", "json"].includes(ext)) {
      setError("Unsupported file type. Choose a PDF, TXT, CSV, or JSON file.");
      return;
    }
    if (picked.size > 2 * 1024 * 1024) {
      setError("File exceeds the 2 MB limit. Paste the text or upload a smaller file.");
      return;
    }
    setError(null);
    setFile(picked);
  }

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  const reviewHeading = React.useRef<HTMLHeadingElement>(null);
  const focusReview = React.useRef(false);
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
      .then((h) => { setLiveReady(h.configured); if (!h.configured) setExtractor("labeled_text"); })
      .catch(() => { if (!controller.signal.aborted) setExtractor("labeled_text"); });
    if (!workspaceLoading && !isDemo) {
      void fetchIntakes(controller.signal)
        .then((r) => { if (!controller.signal.aborted) setDrafts(r.intakes); })
        .catch((e) => {
          if (!controller.signal.aborted)
            setError(e instanceof Error ? e.message : "Could not load drafts.");
        })
        .finally(() => { if (!controller.signal.aborted) setDraftListReady(true); });
      if (initialId)
        void fetchIntake(initialId, controller.signal)
          .then((r) => { if (!controller.signal.aborted) adopt(r.intake); })
          .catch((e) => {
            if (!controller.signal.aborted)
              setError(
                e instanceof Error ? e.message : "Could not load draft.",
              );
          })
          .finally(() => { if (!controller.signal.aborted) setInitialDraftResolved(initialId); });
    }
    return () => controller.abort();
  }, [workspaceLoading, isDemo, initialId, adopt]);
  React.useEffect(() => () => abort.current?.abort(), []);
  React.useEffect(() => {
    if (!focusReview.current || !intake) return;
    reviewHeading.current?.focus();
    focusReview.current = false;
  }, [intake]);
  function edit(updater: (old: IntakeValues) => IntakeValues) {
    setValues((old) => (old ? updater(old) : old));
    setDirty(true);
    setConfirmed(false);
  }
  const hasSource = sourceMode === "file" ? Boolean(file) : source.trim().length >= 10;

  async function prepare() {
    if (busy || !canMutate || !hasSource) return;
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
      if (sourceMode === "file" && file) {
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
      if (!controller.signal.aborted) {
        focusReview.current = true;
        adopt(r.intake);
        toast.success("Draft prepared. Review the extracted facts.");
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        const message = e instanceof Error ? e.message : "Could not prepare this draft.";
        setError(message);
        toast.error(message);
      }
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
      toast.success("Draft corrections saved.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to save corrections.";
      setError(message);
      toast.error(message);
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
      toast.success("Shipment facts verified. Recovery case created.");
      await reload();
      router.push(
        `/cases/${encodeURIComponent(r.shipment.id)}?tab=investigation#case-investigation`,
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Verification could not complete.";
      setError(message);
      toast.error(message);
      setBusy(null);
    }
  }
  async function openDraft(id: string) {
    if (busy) return;
    setBusy("open");
    setError(null);
    try {
      const result = await fetchIntake(id);
      focusReview.current = true;
      adopt(result.intake);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to load draft.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }
  const frozen =
    intake?.status === "converted" || intake?.status === "confirming";
  if (!isDemo && initialId && initialDraftResolved !== initialId && !intake) {
    return <LoadingPanel label="Opening saved draft…" layout="form" heading />;
  }
  const currentStep = intake?.status === "converted" ? 2 : intake ? 1 : 0;
  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      <header className="workbench-enter flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-[#e6e4e1] pb-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,4vw,2.5rem)] leading-tight text-[#22211f]">Start a recovery case</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#615d59]">
            Add a carrier update, then check the draft against the source before opening the case.
          </p>
        </div>
        {canMutate && (
          <Button asChild variant="outline" size="sm" className="min-h-10">
            <Link href="/shipments/new"><PenLine aria-hidden="true" /> Enter facts manually</Link>
          </Button>
        )}
      </header>
      {!isDemo && (
        <ol
          aria-label="Case intake progress"
          className="workbench-enter flex flex-wrap items-center gap-3 rounded-2xl border border-[#e6e4e1] bg-white px-4 py-3 sm:gap-4 sm:px-5"
          style={{ animationDelay: "35ms" }}
        >
          {["Add source", "Review draft", "Open case"].map((label, index) => {
            const completed = index < currentStep;
            const active = index === currentStep;
            return (
              <React.Fragment key={label}>
                <li
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-2 text-xs sm:text-sm ${
                    active
                      ? "font-semibold text-[#111111]"
                      : completed
                        ? "font-medium text-[#245d4b]"
                        : "font-medium text-[#7a746b]"
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-colors ${
                      active
                        ? "bg-[#111111] text-white"
                        : completed
                          ? "bg-[#e9f3ee] text-[#245d4b]"
                          : "border border-[#dedad2] bg-[#faf8f4] text-[#7a746b]"
                    }`}
                    aria-hidden="true"
                  >
                    {completed ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  <span>{label}</span>
                  {completed && <span className="sr-only"> complete</span>}
                </li>
                {index < 2 && (
                  <div
                    aria-hidden="true"
                    className="hidden h-px flex-1 bg-[#e8e5df] sm:block"
                  />
                )}
              </React.Fragment>
            );
          })}
        </ol>
      )}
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
          </CardContent>
        </Card>
      ) : (
        <>
          <div className={`grid min-w-0 items-start gap-5 ${canMutate && !values ? "pb-20 sm:pb-0" : ""} lg:grid-cols-[minmax(0,1fr)_300px]`}>
            <div className="min-w-0 space-y-4">
              <Card className="min-w-0 gap-0 overflow-hidden rounded-[18px] border-[#e6e4e0] bg-white py-0 shadow-none">
                <CardHeader className="gap-1 border-b border-[#efede9] px-5 py-4 sm:px-6">
                  <h2 className="text-[16px] font-semibold text-[#111111]">Shipment source</h2>
                  <CardDescription className="text-[13px] text-[#615d59]">
                    Use a carrier email, a quote sheet, or a status update.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 px-5 pt-4 pb-5 sm:px-6">
                  <Tabs value={sourceMode} onValueChange={(value) => {
                    if (value === "text" || value === "file") setSourceMode(value);
                  }} className="min-w-0 gap-3.5">
                    <TabsList aria-label="Shipment source type" variant="line" className="h-auto w-full justify-start gap-4 border-b border-[#efede9] p-0">
                      <TabsTrigger disabled={!!busy} value="text" className="min-h-10 flex-none px-1 text-[13px] after:bottom-[-1px] after:bg-[#111111] focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none data-[state=active]:text-[#111111]">
                        <FileText aria-hidden="true" /> Paste update
                      </TabsTrigger>
                      <TabsTrigger disabled={!!busy} value="file" className="min-h-10 flex-none px-1 text-[13px] after:bottom-[-1px] after:bg-[#111111] focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none data-[state=active]:text-[#111111]">
                        <Upload aria-hidden="true" /> Upload document
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="text" className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="source-text" className="block text-[13px] font-medium text-[#22211f]">
                          Paste carrier update
                        </label>
                        <span id="source-text-limit" className="text-xs tabular-nums text-[#7a746b]">
                          {source.length.toLocaleString()} / 16,000
                        </span>
                      </div>
                      <Textarea
                        id="source-text"
                        rows={6}
                        value={source}
                        onChange={(event) => setSource(event.target.value)}
                        maxLength={16000}
                        disabled={!!busy || !canMutate}
                        placeholder="Paste the carrier email, revised delivery date, and any quotes."
                        aria-describedby="source-text-limit"
                        className="min-h-40 resize-y rounded-xl border-[#e2ded7] bg-[#fcfbf9] leading-relaxed focus:bg-white"
                      />
                      <details className="group pt-0.5">
                        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-[#e2ded7] bg-[#faf8f4] px-3 py-1 text-xs font-medium text-[#3d3a36] transition-colors hover:bg-[#f2efe9] [&::-webkit-details-marker]:hidden">
                          Use an example
                          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Example carrier emails">
                          {CARRIER_EMAIL_EXAMPLES.map(({ name, text }) => (
                            <Button key={name} type="button" variant="outline" size="sm" disabled={!!busy || !canMutate} onClick={() => {
                              setSource(text);
                              if (liveReady) setExtractor("ai");
                              document.getElementById("source-text")?.focus();
                            }}>{name}</Button>
                          ))}
                        </div>
                      </details>
                    </TabsContent>
                    <TabsContent value="file" forceMount className={sourceMode === "file" ? "space-y-3" : "hidden"}>
                      <input
                        ref={fileInput}
                        id="intake-file"
                        type="file"
                        accept=".pdf,.txt,.csv,.json"
                        disabled={!!busy || !canMutate}
                        aria-describedby="intake-file-help"
                        className="sr-only"
                        onChange={(event) => {
                          handlePickedFile(event.target.files?.[0] ?? null);
                        }}
                      />

                      {!file ? (
                        <div
                          role="button"
                          tabIndex={!!busy || !canMutate ? -1 : 0}
                          aria-label="Upload a document by dropping a file or browsing"
                          onClick={() => {
                            if (!busy && canMutate) fileInput.current?.click();
                          }}
                          onKeyDown={(event) => {
                            if ((event.key === "Enter" || event.key === " ") && !busy && canMutate) {
                              event.preventDefault();
                              fileInput.current?.click();
                            }
                          }}
                          onDragEnter={(event) => {
                            event.preventDefault();
                            if (!busy && canMutate) setIsDragging(true);
                          }}
                          onDragOver={(event) => {
                            event.preventDefault();
                            if (!busy && canMutate) setIsDragging(true);
                          }}
                          onDragLeave={(event) => {
                            event.preventDefault();
                            setIsDragging(false);
                          }}
                          onDrop={(event) => {
                            event.preventDefault();
                            setIsDragging(false);
                            if (busy || !canMutate) return;
                            handlePickedFile(event.dataTransfer.files?.[0] ?? null);
                          }}
                          className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-all ${
                            isDragging
                              ? "border-[#111111] bg-[#f3f1ed] scale-[0.995]"
                              : "border-[#d8d3cb] bg-[#fcfbf9] hover:border-[#a8a196] hover:bg-[#faf8f4]"
                          } ${!!busy || !canMutate ? "pointer-events-none opacity-60" : ""}`}
                        >
                          <div
                            className={`mb-3.5 flex size-12 items-center justify-center rounded-2xl border bg-white shadow-xs transition-transform group-hover:-translate-y-0.5 ${
                              isDragging ? "border-[#111111] scale-105" : "border-[#e6e4e0]"
                            }`}
                          >
                            <Upload className="size-5 text-[#111111]" aria-hidden="true" />
                          </div>
                          <p className="text-[14px] font-medium text-[#111111]">
                            {isDragging ? (
                              "Drop your document to attach"
                            ) : (
                              <>
                                Drag &amp; drop your document here, or{" "}
                                <span className="underline decoration-[#a8a196] underline-offset-4">
                                  browse
                                </span>
                              </>
                            )}
                          </p>
                          <p id="intake-file-help" className="mt-1.5 text-xs text-[#615d59]">
                            Up to 2 MB and 12 PDF pages · For scanned PDFs, paste text instead
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                            {["PDF", "TXT", "CSV", "JSON"].map((ext) => (
                              <span
                                key={ext}
                                className="rounded-md border border-[#e6e4e0] bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#615d59]"
                              >
                                {ext}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2ded7] bg-[#faf8f4] p-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#e2ded7] bg-white text-[#111111]">
                              <FileText className="size-5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-sm font-semibold text-[#111111]">
                                  {file.name}
                                </p>
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e9f3ee] px-2 py-0.5 text-[11px] font-medium text-[#245d4b]">
                                  <CheckCircle2 className="size-3" aria-hidden="true" />
                                  Ready
                                </span>
                              </div>
                              <p className="mt-0.5 font-mono text-xs text-[#615d59]">
                                {formatFileSize(file.size)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!!busy || !canMutate}
                              onClick={() => fileInput.current?.click()}
                              className="h-8 rounded-full border-[#dedad2] bg-white px-3 text-xs"
                            >
                              Replace
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Remove document"
                              disabled={!!busy || !canMutate}
                              onClick={() => {
                                setFile(null);
                                if (fileInput.current) fileInput.current.value = "";
                              }}
                              className="size-8 rounded-full text-[#615d59] hover:bg-[#efede9] hover:text-[#111111]"
                            >
                              <X className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>

                  <div className="flex flex-col gap-3 rounded-xl border border-[#ece9e4] bg-[#faf8f4] p-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <label htmlFor="intake-method" className="block text-xs font-medium text-[#3d3a36]">
                        Extraction method
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <Select
                          value={extractor}
                          disabled={!!busy || !canMutate}
                          onValueChange={(value) => {
                            setExtractor(value === "ai" ? "ai" : "labeled_text");
                          }}
                        >
                          <SelectTrigger
                            id="intake-method"
                            aria-describedby="intake-method-help"
                            className="h-10 w-full rounded-xl border-[#dedad2] bg-white text-[13px] font-medium text-[#111111] shadow-none sm:w-[250px]"
                          >
                            <SelectValue placeholder="Choose extraction method" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#e6e4e0] bg-white">
                            <SelectItem value="labeled_text" className="rounded-lg">
                              <span className="flex items-center gap-2">
                                <Cpu className="size-3.5 text-[#615d59]" aria-hidden="true" />
                                <span>Local parser (instant)</span>
                              </span>
                            </SelectItem>
                            <SelectItem value="ai" disabled={!liveReady} className="rounded-lg">
                              <span className="flex items-center gap-2">
                                <Sparkles className="size-3.5 text-[#245d4b]" aria-hidden="true" />
                                <span>AI assist for missing details</span>
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p id="intake-method-help" className="text-xs text-[#615d59]">
                          {liveReady ? "Local parser runs first; AI fills gaps." : "Local parser only."}
                        </p>
                      </div>
                    </div>
                    {canMutate && (
                      <div className={`flex items-center justify-end gap-2 ${values ? "" : "fixed inset-x-0 bottom-0 z-30 border-t bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:border-0 sm:bg-transparent sm:p-0"}`}>
                        {busy === "prepare" && (
                          <Button type="button" variant="outline" className="h-10 rounded-full" onClick={() => {
                            abort.current?.abort();
                            setBusy(null);
                          }}><Square aria-hidden="true" /> Stop</Button>
                        )}
                        <Button
                          type="button"
                          onClick={() => void prepare()}
                          disabled={!!busy || !hasSource}
                          className="min-h-11 flex-1 sm:flex-none"
                        >
                          {busy === "prepare" ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                          {busy === "prepare" ? "Preparing draft…" : "Prepare draft"}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <details className="group rounded-[18px] border border-[#e6e4e0] bg-white px-5 py-3.5 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-[#111111] [&::-webkit-details-marker]:hidden">
                  <FileText className="size-4 text-[#615d59]" aria-hidden="true" />
                  Extract late fees from a contract
                  <ChevronDown className="ml-auto size-4 text-[#615d59] transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="mt-3 border-t border-[#efede9] pt-3">
                  {!values && <p className="mb-3 text-sm text-[#615d59]">Prepare a shipment draft first to apply terms from a contract.</p>}
                  <SlaContractExtractorCard
                    onConfirmTerms={(terms) => {
                      if (values && !frozen && canMutate) {
                        edit((draft) => ({
                          ...draft,
                          penaltyPerDayUsd: formatDollarsInputFromCents(terms.penaltyPerDayCents),
                          deadlineDays: String(terms.deadlineDays),
                        }));
                      }
                    }}
                  />
                </div>
              </details>
            </div>

            <aside aria-label="Intake reference and drafts" className="min-w-0 space-y-4">
              <section className="rounded-[18px] border border-[#e6e4e0] bg-white p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
                  <ClipboardList className="size-4 text-[#615d59]" aria-hidden="true" /> What to include
                </h2>
                <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#524e49]">
                  {[
                    "Shipment reference and destination",
                    "Promised delivery and revised arrival",
                    "Booking budget and late fees",
                    "At least one quote with price and ETA",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#8a8276]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-[18px] border border-[#e6e4e0] bg-white p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
                  <Archive className="size-4 text-[#615d59]" aria-hidden="true" /> Saved drafts
                </h2>
                {busy === "open" ? (
                  <p role="status" className="mt-3 text-sm text-muted-foreground">Opening draft…</p>
                ) : !draftListReady && !drafts.length ? (
                  <p role="status" className="mt-3 text-sm text-muted-foreground">Loading saved drafts…</p>
                ) : drafts.length ? (
                  <ul className="mt-3 max-h-72 divide-y divide-[#efede9] overflow-y-auto">
                    {drafts.map((draft) => (
                      <li key={draft.id}>
                        <button type="button" disabled={!!busy} aria-pressed={draft.id === intake?.id} onClick={() => void openDraft(draft.id)} className="w-full rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[#f6f5f4] aria-pressed:bg-[#f2efe9]">
                          <span className="block truncate text-sm font-medium text-[#111111]">{draft.values.reference || draft.sourceName}</span>
                          <span className="mt-0.5 block text-xs text-[#615d59]">
                            {draft.status === "needs_input" ? `${draft.issues.length} facts need input`
                              : draft.status === "converted" ? "Verified and converted"
                              : draft.status === "confirming" ? "Confirmation interrupted · Resume" : "Ready for verification"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-[13px] leading-relaxed text-[#615d59]">
                    Your prepared drafts will appear here.
                  </p>
                )}
              </section>
            </aside>
          </div>
          {intake && values && (
            <Card className="workbench-enter gap-0 py-0">
              <CardHeader className="gap-1 border-b border-[#e6e4e1] px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 ref={reviewHeading} tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">Review and complete the facts</h2>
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
              <CardContent className="space-y-6 px-4 pt-4 pb-5 sm:px-6">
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
                        {values[f.key] && values[f.key] === intake.values[f.key] && intake.evidence.some((entry) => entry.field === f.key) && (
                          <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800" title={intake.evidence.find((entry) => entry.field === f.key)?.quote}>From your text</span>
                        )}
                        {intake.issues.some((issue) => issue.field === f.key || issueLabels[issue.field] === f.label ||
                          (f.key === "penaltyPerDayUsd" && issue.field === "penaltyPerDayCents") ||
                          (f.key === "totalLateFeeUsd" && issue.field === "penaltyCapCents") ||
                          (f.key === "budgetCapUsd" && issue.field === "budgetCapCents") ||
                          (f.key === "cargoValueUsd" && issue.field === "cargoValueCents")) && (
                          <span className="ml-2 text-red-700">Needs review</span>
                        )}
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
                        {intake.evidence.find((entry) => entry.field === `routes.${index}`) && JSON.stringify(intake.values.routes[index]) === JSON.stringify(r) && (
                          <p className="col-span-full text-xs font-medium text-emerald-800">From your text</p>
                        )}
                        {intake.issues.some((issue) => issue.field.startsWith(`routes.${index}.`)) && (
                          <p className="col-span-full text-xs font-medium text-red-700">This quote needs review</p>
                        )}
                        {(
                          [
                            "id",
                            "carrier",
                            "mode",
                            "priceUsd",
                            "etaDays",
                            "arrivalDate",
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
                                  arrivalDate: "Arrival date (optional)",
                                }[key]
                              }
                            </label>
                            {key === "mode" ? (
                              <NativeSelect
                                id={`route-${index}-${key}`}
                                value={r[key] ?? ""}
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
                                value={r[key] ?? ""}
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
                        className="mt-1 size-4 accent-[#111111]"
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
                          : "Save case and open comparison"}
                        <ArrowRight />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      The case opens with verified facts. Choose a quick cost comparison or ask AI to review the evidence.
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
