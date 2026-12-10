"use client";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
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
import { settingsSchema, type WorkspaceSettings } from "@/lib/saas-contracts";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { CheckStatusBadge } from "@/components/workspace/StatusBadge";
import { Button } from "@/components/ui/button";

const TIMEZONE_OPTIONS: WorkspaceSettings["timezone"][] = [
  "UTC",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Amsterdam",
  "America/New_York",
];

export function SettingsView() {
  const { data, isDemo, isViewer, canMutate, reload } = useWorkspace();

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
  const [themeMode, setThemeMode] = React.useState<"light" | "dark">("light");

  const toggleTheme = (next: "light" | "dark") => {
    setThemeMode(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("reroute-theme", next);
    } catch {
      /* Ignore storage errors */
    }
  };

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
    if (!canMutate || saving) return;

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
      await reload();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  const checks = data?.checks ?? [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#efebef] pb-5">
        <h1 className="font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
          Workspace Settings
        </h1>
        <p className="mt-1.5 text-[14px] text-[#696969]">
          Configure workspace identity, display timezone, and default SLA terms
          for new shipments. Currency is fixed to USD.
        </p>
      </div>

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
            href="/login?next=/settings"
            className="inline-flex h-9 items-center rounded-full bg-[#151515] px-4 text-[13px] font-semibold text-white hover:bg-black"
          >
            Sign in
          </Link>
        </div>
      )}

      {isViewer && (
        <div
          role="status"
          className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-4 text-[14px] text-[#696969]"
        >
          Your role is <strong className="text-[#1d1d1d]">Viewer</strong>.
          Settings are read-only.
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 space-y-5 rounded-[16px] border border-[#e6e6e6] bg-white p-5 sm:p-6"
            noValidate
          >
            <h2 className="font-sora text-[17px] text-[#1d1d1d]">
              General &amp; SLA defaults
            </h2>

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
                className="flex items-center gap-2 rounded-[12px] border border-[#b7eef2] bg-[#eeffff] px-4 py-3 text-[13px] font-medium text-[#006772]"
              >
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                Workspace settings saved.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-workspace"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
                >
                  Workspace name
                </label>
                <Input
                  id="set-workspace"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={!canMutate}
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] disabled:bg-[#F7F5F2] disabled:text-[#696969] focus:border-[#1d1d1d] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="set-operator"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
                >
                  Primary operator label
                </label>
                <Input
                  id="set-operator"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={!canMutate}
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] disabled:bg-[#F7F5F2] disabled:text-[#696969] focus:border-[#1d1d1d] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="set-timezone"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
                >
                  Display timezone
                </label>
                <NativeSelect
                  id="set-timezone"
                  disabled={!canMutate}
                  value={timezone}
                  onChange={(e) =>
                    setTimezone(e.target.value as WorkspaceSettings["timezone"])
                  }
                  className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] disabled:bg-[#F7F5F2] disabled:text-[#696969] focus:border-[#1d1d1d] focus:outline-none"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]">
                  Settlement currency
                </span>
                <div className="flex h-10 items-center justify-between rounded-[12px] border border-[#e6e6e6] bg-[#fcfafc] px-3.5 text-[14px] text-[#454245]">
                  <span className="font-mono font-semibold text-[#1d1d1d]">
                    USD
                  </span>
                  <span className="text-[12px] text-[#696969]">
                    Fixed (integer cents)
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="set-budget"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
                >
                  Default reroute budget cap (USD)
                </label>
                <Input
                  id="set-budget"
                  type="text"
                  inputMode="decimal"
                  required
                  disabled={!canMutate}
                  value={defaultBudgetUsd}
                  onChange={(e) => setDefaultBudgetUsd(e.target.value)}
                  className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] disabled:bg-[#F7F5F2] disabled:text-[#696969] focus:border-[#1d1d1d] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="set-penalty"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
                >
                  Default daily SLA penalty (USD/day)
                </label>
                <Input
                  id="set-penalty"
                  type="text"
                  inputMode="decimal"
                  required
                  disabled={!canMutate}
                  value={defaultPenaltyUsd}
                  onChange={(e) => setDefaultPenaltyUsd(e.target.value)}
                  className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] disabled:bg-[#F7F5F2] disabled:text-[#696969] focus:border-[#1d1d1d] focus:outline-none"
                />
              </div>
            </div>

            {canMutate ? (
              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-full bg-[#151515] px-6 text-[14px] font-semibold text-white hover:bg-black"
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
              <div className="flex justify-end pt-2">
                <Link
                  href="/login?next=/settings"
                  className="inline-flex h-10 items-center rounded-full bg-[#151515] px-5 text-[14px] font-semibold text-white hover:bg-black"
                >
                  Sign in to save settings
                </Link>
              </div>
            ) : null}
          </form>

          {/* Server-Side Integration Status (no secret inputs or rendering) */}
          <section className="lg:col-span-5 space-y-4 rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-[#006772]"
                  aria-hidden="true"
                />
                <h2 className="font-sora text-[17px] text-[#1d1d1d]">
                  Server integrations
                </h2>
              </div>
              <Link
                href="/checks"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1d1d1d] hover:underline"
              >
                Checks
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <p className="text-[13px] leading-[1.55] text-[#696969]">
              Credentials for MongoDB, Groq, HMAC signing, and Langfuse are
              managed exclusively through server environment variables and never
              rendered or edited in the browser.
            </p>

            {checks.length === 0 ? (
              <p className="text-[13px] text-[#696969]">
                Check statuses are available on the Checks page.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {checks.map((check) => (
                  <li
                    key={check.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] border border-[#e6e6e6] bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#1d1d1d]">
                        {check.name}
                      </div>
                      <div className="truncate text-[11.5px] text-[#696969]">
                        {check.detail}
                      </div>
                    </div>
                    <CheckStatusBadge status={check.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-6 space-y-3">
            <h2 className="font-sora text-[18px] text-[#111111]">
              Appearance
            </h2>
            <p className="text-[13px] text-[#555555]">
              Switch between light warm-paper mode and dark workspace mode.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={themeMode === "light" ? "default" : "outline"}
                size="sm"
                onClick={() => toggleTheme("light")}
                className="gap-1.5 text-xs"
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Light
              </Button>
              <Button
                type="button"
                variant={themeMode === "dark" ? "default" : "outline"}
                size="sm"
                onClick={() => toggleTheme("dark")}
                className="gap-1.5 text-xs"
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Dark
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
