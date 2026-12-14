"use client";
import { toast } from "sonner";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  UserRound,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  Sun,
} from "lucide-react";
import {
  formatDollarsInputFromCents,
  parseDollarsToCents,
} from "@/frontend/format";
import { fetchSettings, saveSettings } from "@/frontend/saas-api";
import { settingsSchema, type AppUser, type WorkspaceSettings } from "@/lib/saas-contracts";
import { WorkspaceAccessPanel } from "./WorkspaceAccessPanel";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { CheckStatusBadge } from "@/components/workspace/StatusBadge";
import { Button } from "@/components/ui/button";

function readTheme() {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribeToTheme(onChange: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === "reroute-theme") {
      document.documentElement.classList.toggle("dark", event.newValue === "dark");
      onChange();
    }
  };
  window.addEventListener("reroute:theme-changed", onChange);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener("reroute:theme-changed", onChange);
    window.removeEventListener("storage", sync);
  };
}

function setWorkspaceTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try { localStorage.setItem("reroute-theme", theme); } catch { /* Keep the current page usable without storage. */ }
  window.dispatchEvent(new Event("reroute:theme-changed"));
}

const TIMEZONE_OPTIONS: WorkspaceSettings["timezone"][] = [
  "UTC",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Amsterdam",
  "America/New_York",
];

export function SettingsView() {
  const { data, user, isDemo, reload } = useWorkspace();

  const canManageSettings = hasWorkspacePermission(user?.role, "manage_settings");

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [workspaceName, setWorkspaceName] = React.useState("");
  const [operatorName, setOperatorName] = React.useState("");
  const [timezone, setTimezone] =
    React.useState<WorkspaceSettings["timezone"]>("UTC");
  const [defaultBudgetUsd, setDefaultBudgetUsd] = React.useState("4500");
  const [defaultPenaltyUsd, setDefaultPenaltyUsd] = React.useState("1500");

  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState(false);
  const themeMode = React.useSyncExternalStore(subscribeToTheme, readTheme, () => "light");

  const hydrateForm = React.useCallback((settings: WorkspaceSettings) => {
    setWorkspaceName(settings.workspaceName);
    setOperatorName(settings.operatorName);
    setTimezone(settings.timezone);
    setDefaultBudgetUsd(
      formatDollarsInputFromCents(settings.defaultBudgetCents),
    );
    setDefaultPenaltyUsd(
      formatDollarsInputFromCents(settings.defaultPenaltyCents),
    );
  }, []);

  const loadSettings = React.useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchSettings(signal);
        if (signal?.aborted) return;
        hydrateForm(res.settings);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load workspace settings.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [hydrateForm],
  );

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchSettings(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        hydrateForm(res.settings);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load workspace settings.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [hydrateForm]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageSettings || saving) return;

    setSaveError(null);
    setSaveSuccess(false);

    const budgetCents = parseDollarsToCents(defaultBudgetUsd);
    if (budgetCents === null) {
      setSaveError(
        "Default budget cap must be a valid USD amount between $0 and $1,000,000.",
      );
      return;
    }

    const penaltyCents = parseDollarsToCents(defaultPenaltyUsd);
    if (penaltyCents === null) {
      setSaveError(
        "Default daily penalty must be a valid USD amount between $0 and $1,000,000.",
      );
      return;
    }

    const parsed = settingsSchema.safeParse({
      workspaceName: workspaceName.trim(),
      operatorName: operatorName.trim(),
      timezone,
      currency: "USD",
      defaultBudgetCents: budgetCents,
      defaultPenaltyCents: penaltyCents,
    });

    if (!parsed.success) {
      setSaveError(
        parsed.error.issues[0]?.message ??
          "Check settings values and try again.",
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await saveSettings(parsed.data);
      hydrateForm(updated);
      setSaveSuccess(true);
      toast.success("Workspace settings saved.");
      await reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save settings.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const checks = data?.checks ?? [];

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      <div className="border-b border-[#e6e4e1] pb-5">
        <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
          Workspace settings
        </h1>
        <p className="mt-1.5 text-[14px] text-[#615d59]">
          Manage workspace access, appearance, and defaults for new cases.
        </p>
      </div>

      {user && (
        <section
          aria-label="Signed-in account"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#e6e4e0] bg-white p-4 sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#e6e4e0] bg-[#faf8f4] text-[#111111]">
              <UserRound className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[#111111]">{user.name}</h2>
                <span className="rounded-full bg-[#f3f1ed] px-2 py-0.5 text-[11px] font-medium capitalize text-[#524e49]">
                  {user.role === "operator" ? "staff" : user.role}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#615d59]">
                {user.email} · {roleDescriptions[user.role]}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-full border-[#e2ded7] bg-white px-4 text-[#111111] hover:bg-[#f7f5f2]"
            asChild
          >
            <a href="#workflow-guide">
              <BookOpen className="size-3.5" aria-hidden="true" />
              Workflow guide
            </a>
          </Button>
        </section>
      )}

      <WorkspaceAccessPanel />

      {isDemo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#bba7bc]/40 bg-[#f4ede4] p-4 sm:px-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-[#696969]"
              aria-hidden="true"
            />
            <p className="text-[14px] text-[#696969]">
              <strong className="font-semibold text-[#1d1d1d]">
                Demo mode:
              </strong>{" "}
              Settings below reflect demo defaults and cannot be persisted
              without an account. Sign in to customize and save workspace
              settings.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-full bg-[#151515] px-4 text-[13px] font-semibold text-white hover:bg-black"
          >
            Sign in
          </Link>
        </div>
      )}

      {user && !canManageSettings && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 text-[14px] text-[#696969]"
        >
          A manager can change workspace defaults.
        </div>
      )}

      {loading && !workspaceName ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Loading workspace settings…
        </div>
      ) : error && !workspaceName ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-5 text-[14px] text-[#a93210]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadSettings()}
            className="h-9 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-[18px] border border-[#e6e4e0] bg-white p-5 sm:p-6"
              noValidate
            >
              <div>
                <h2 className="font-sora text-[17px] font-semibold text-[#111111]">
                  General and SLA defaults
                </h2>
                <p className="mt-1 text-[13px] text-[#615d59]">
                  Budget and late-fee defaults apply to new cases. Review actual carrier and SLA terms before verifying a case.
                </p>
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#cc4117]/40 bg-[#fff1ec] px-4 py-3 text-[13px] font-medium text-[#a93210]"
                >
                  {saveError}
                </div>
              )}

              {saveSuccess && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-[12px] border border-[#c6ded5] bg-[#e9f3ee] px-4 py-3 text-[13px] font-medium text-[#245d4b]"
                >
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  Workspace settings saved.
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="set-workspace"
                    className="mb-1.5 block text-[13px] font-medium text-[#22211f]"
                  >
                    Workspace name
                  </label>
                  <Input
                    id="set-workspace"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    disabled={!canManageSettings}
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#dedad2] bg-[#fcfbf9] px-3.5 text-[14px] text-[#111111] focus:bg-white disabled:bg-[#f5f3ef] disabled:text-[#696969]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-operator"
                    className="mb-1.5 block text-[13px] font-medium text-[#22211f]"
                  >
                    Your display name
                  </label>
                  <Input
                    id="set-operator"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    disabled={!canManageSettings}
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#dedad2] bg-[#fcfbf9] px-3.5 text-[14px] text-[#111111] focus:bg-white disabled:bg-[#f5f3ef] disabled:text-[#696969]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-timezone"
                    className="mb-1.5 block text-[13px] font-medium text-[#22211f]"
                  >
                    Display timezone
                  </label>
                  <NativeSelect
                    id="set-timezone"
                    disabled={!canManageSettings}
                    value={timezone}
                    onChange={(e) =>
                      setTimezone(e.target.value as WorkspaceSettings["timezone"])
                    }
                    className="h-10 w-full rounded-xl border border-[#dedad2] bg-[#fcfbf9] px-3.5 text-[14px] text-[#111111] disabled:bg-[#f5f3ef] disabled:text-[#696969]"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div>
                  <span className="mb-1.5 block text-[13px] font-medium text-[#22211f]">
                    Settlement currency
                  </span>
                  <div className="flex h-10 items-center justify-between rounded-xl border border-[#e6e4e0] bg-[#faf8f4] px-3.5 text-[14px] text-[#524e49]">
                    <span className="font-mono font-semibold text-[#111111]">
                      USD
                    </span>
                    <span className="text-[12px] text-[#615d59]">
                      Fixed (integer cents)
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="set-budget"
                    className="mb-1.5 block text-[13px] font-medium text-[#22211f]"
                  >
                    Default reroute budget cap (USD)
                  </label>
                  <Input
                    id="set-budget"
                    type="text"
                    inputMode="decimal"
                    required
                    disabled={!canManageSettings}
                    value={defaultBudgetUsd}
                    onChange={(e) => setDefaultBudgetUsd(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#dedad2] bg-[#fcfbf9] px-3.5 font-mono text-[14px] tabular-nums text-[#111111] focus:bg-white disabled:bg-[#f5f3ef] disabled:text-[#696969]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-penalty"
                    className="mb-1.5 block text-[13px] font-medium text-[#22211f]"
                  >
                    Default daily SLA penalty (USD/day)
                  </label>
                  <Input
                    id="set-penalty"
                    type="text"
                    inputMode="decimal"
                    required
                    disabled={!canManageSettings}
                    value={defaultPenaltyUsd}
                    onChange={(e) => setDefaultPenaltyUsd(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#dedad2] bg-[#fcfbf9] px-3.5 font-mono text-[14px] tabular-nums text-[#111111] focus:bg-white disabled:bg-[#f5f3ef] disabled:text-[#696969]"
                  />
                </div>
              </div>

              {canManageSettings ? (
                <div className="flex justify-end border-t border-[#efede9] pt-4">
                  <Button
                    type="submit"
                    disabled={saving}
                    className="h-10 rounded-full bg-[#111111] px-6 text-[13px] font-semibold text-white shadow-none hover:bg-[#2a2a2a]"
                  >
                    {saving ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Save className="size-4" aria-hidden="true" />
                        Save settings
                      </>
                    )}
                  </Button>
                </div>
              ) : isDemo ? (
                <div className="flex justify-end border-t border-[#efede9] pt-4">
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#2a2a2a]"
                  >
                    Sign in to save settings
                  </Link>
                </div>
              ) : null}
            </form>

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#e6e4e0] bg-white p-5 sm:p-6">
              <div>
                <h2 className="font-sora text-[16px] font-semibold text-[#111111]">
                  Appearance
                </h2>
                <p className="mt-1 text-[13px] text-[#615d59]">
                  Switch between light warm-paper mode and dark workspace mode.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full border border-[#e6e4e0] bg-[#faf8f4] p-1">
                <Button
                  type="button"
                  variant={themeMode === "light" ? "default" : "ghost"}
                  size="sm"
                  aria-pressed={themeMode === "light"}
                  onClick={() => setWorkspaceTheme("light")}
                  className="h-8 gap-1.5 rounded-full px-3.5 text-xs"
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Light
                </Button>
                <Button
                  type="button"
                  variant={themeMode === "dark" ? "default" : "ghost"}
                  size="sm"
                  aria-pressed={themeMode === "dark"}
                  onClick={() => setWorkspaceTheme("dark")}
                  className="h-8 gap-1.5 rounded-full px-3.5 text-xs"
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Dark
                </Button>
              </div>
            </section>
          </div>

          {/* Server-Side Integration Status (no secret inputs or rendering) */}
          <section className="lg:col-span-5 space-y-4 rounded-[18px] border border-[#e6e4e0] bg-[#faf8f4] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-[#245d4b]"
                  aria-hidden="true"
                />
                <h2 className="font-sora text-[17px] font-semibold text-[#111111]">
                  Server integrations
                </h2>
              </div>
              <Link
                href="/checks"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#111111] hover:underline"
              >
                Checks
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <p className="text-[13px] leading-[1.55] text-[#615d59]">
              Credentials for MongoDB, Groq, HMAC signing, and Langfuse are managed exclusively through server environment variables and never rendered in the browser.
            </p>

            {checks.length === 0 ? (
              <p className="text-[13px] text-[#615d59]">
                Check statuses are available on the Checks page.
              </p>
            ) : (
              <ul className="space-y-2">
                {checks.map((check) => (
                  <li
                    key={check.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#e6e4e0] bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#111111]">
                        {check.name}
                      </div>
                      <div className="truncate text-[11.5px] text-[#615d59]">
                        {check.detail}
                      </div>
                    </div>
                    <CheckStatusBadge status={check.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      <WorkflowGuide />
    </div>
  );
}


const roleDescriptions: Record<AppUser["role"], string> = {
  analyst: "Create and verify cases, investigate, and submit proposals.",
  operator: "Create and verify cases, investigate, and submit proposals.",
  manager: "Review submissions, approve or reject proposals, and verify outcomes.",
  viewer: "View case facts, investigations, and history.",
};

function WorkflowGuide() {
  return (
    <section id="workflow-guide" aria-labelledby="workflow-guide-title" className="scroll-mt-24 space-y-4 rounded-[18px] border border-[#e6e4e0] bg-white p-5 sm:p-6">
      <div>
        <h2 id="workflow-guide-title" className="flex items-center gap-2 text-lg font-semibold text-[#111111]"><BookOpen className="size-5 text-[#615d59]" aria-hidden="true" /> Analyst and manager workflow</h2>
        <p className="mt-1 text-sm text-[#615d59]">Work from the same case through verification, approval, and follow-up.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-[#e6e4e0] bg-[#faf8f4] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#111111]"><UserRound className="size-4 text-[#615d59]" aria-hidden="true" /> Analyst or staff</h3>
          <ol className="list-decimal space-y-2 pl-4 text-sm text-[#524e49]">
            <li><strong className="text-[#111111]">Open a recovery case.</strong> Add the carrier update, promised arrival, late fees, budget, and available quotes.</li>
            <li><strong className="text-[#111111]">Verify the facts.</strong> Match the checklist to the carrier update and contract. Correct any discrepancies and confirm the case.</li>
            <li><strong className="text-[#111111]">Compare delivery options.</strong> Use Compare costs to see the cost of holding and each alternate. Use Review with AI to gather evidence for a proposal.</li>
            <li><strong className="text-[#111111]">Record the decision.</strong> From Investigation, select Send to manager and confirm the quote. The proposal stays in Approvals while those case facts are current. For a hold or escalation, verify the outcome and record the follow-up in the case.</li>
          </ol>
          <Button asChild variant="outline" size="sm" className="rounded-full border-[#e2ded7] bg-white"><Link href="/cases">Open recovery cases <ArrowRight aria-hidden="true" /></Link></Button>
        </section>
        <section className="space-y-3 rounded-xl border border-[#e6e4e0] bg-[#faf8f4] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#111111]"><ClipboardCheck className="size-4 text-[#615d59]" aria-hidden="true" /> Manager</h3>
          <ol className="list-decimal space-y-2 pl-4 text-sm text-[#524e49]">
            <li><strong className="text-[#111111]">Open Approvals.</strong> Select the proposal to review the carrier, exact quote, ETA, late fees, and estimated savings.</li>
            <li><strong className="text-[#111111]">Approve or reject.</strong> Approval creates a simulated booking for the exact quote. Rejection requires a reason, which appears in case history.</li>
            <li><strong className="text-[#111111]">Verify the outcome.</strong> Check the receipt in the case, add a follow-up note, and close the case when the checks are complete.</li>
          </ol>
          <Button asChild variant="outline" size="sm" className="rounded-full border-[#e2ded7] bg-white"><Link href="/approvals">Open approvals <ArrowRight aria-hidden="true" /></Link></Button>
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#efede9] pt-4 text-xs leading-relaxed text-[#615d59]">
        <div className="space-y-1">
          <p><strong className="text-[#111111]">Role access.</strong> Managers review, approve or reject, simulate bookings, and manage workspace defaults. Analysts and staff prepare and submit cases. Viewers have read-only access.</p>
          <p><strong className="text-[#111111]">Practice both roles.</strong> Select Try a walkthrough as analyst on the dashboard, then use Continue as demo manager in Approvals.</p>
        </div>
        <Button asChild variant="outline" size="sm" className="rounded-full border-[#e2ded7] bg-white"><Link href="/dashboard">Open dashboard <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </section>
  );
}
