"use client";
import { Input } from "@/components/ui/input";
import { safeNextPath } from "@/frontend/safe-values";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import {
  fetchAuthMe,
  loginUser,
  logoutUser,
  registerUser,
} from "@/frontend/saas-api";
import type { AppUser } from "@/lib/saas-contracts";

export function AuthView({
  initialMode = "login",
  nextPath,
}: {
  initialMode?: "login" | "register";
  nextPath?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"login" | "register">(initialMode);
  const [name, setName] = React.useState("");
  const [workspaceName, setWorkspaceName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [currentUser, setCurrentUser] = React.useState<AppUser | null>(null);
  const [storageConfigured, setStorageConfigured] = React.useState(true);
  const [checkingSession, setCheckingSession] = React.useState(true);

  const loadSession = React.useCallback(async (signal?: AbortSignal) => {
    setCheckingSession(true);
    try {
      const res = await fetchAuthMe(signal);
      if (signal?.aborted) return;
      setCurrentUser(res.user);
      setStorageConfigured(res.storageConfigured);
    } catch {
      if (signal?.aborted) return;
      setCurrentUser(null);
      setStorageConfigured(false);
    } finally {
      if (!signal?.aborted) {
        setCheckingSession(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchAuthMe(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setCurrentUser(res.user);
        setStorageConfigured(res.storageConfigured);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setCurrentUser(null);
        setStorageConfigured(false);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCheckingSession(false);
        }
      });
    return () => controller.abort();
  }, []);

  function validateClientInput(): string | null {
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Enter a valid work email address.";
    }
    if (mode === "register") {
      if (name.trim().length < 2 || name.trim().length > 80) {
        return "Full name must be between 2 and 80 characters.";
      }
      if (workspaceName.trim().length < 2 || workspaceName.trim().length > 80) {
        return "Workspace name must be between 2 and 80 characters.";
      }
      if (password.length < 8) {
        return "Password must be at least 8 characters long.";
      }
    } else if (password.length < 1) {
      return "Enter your password.";
    }
    return null;
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateClientInput();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const user =
        mode === "login"
          ? await loginUser({ email: email.trim(), password })
          : await registerUser({
              name: name.trim(),
              email: email.trim(),
              password,
              workspaceName: workspaceName.trim(),
            });

      setCurrentUser(user);
      window.dispatchEvent(new Event("reroute:auth-changed"));
      router.push(safeNextPath(nextPath));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Check your credentials and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await logoutUser();
      setCurrentUser(null);
      window.dispatchEvent(new Event("reroute:auth-changed"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign out.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#151515]">
      <header className="mx-auto flex h-16 max-w-[1180px] items-center justify-between border-b border-[#f0f0f0] px-4 sm:px-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2.5 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-[#151515]">
            <svg
              width="16"
              height="16"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 22C11 22 11.5 10 17.5 10H24"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M21 7L25 10L21 13"
                stroke="#01d7e4"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
            </svg>
          </span>
          <span className="font-sora text-[16px] tracking-[-0.02em] text-[#151515]">
            Reroute
          </span>
        </Link>

        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-white px-4 text-[13px] font-medium text-[#151515] transition-colors hover:bg-[#f4f7f7]"
        >
          Explore demo workspace
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <main className="mx-auto grid max-w-[1080px] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-14 lg:py-16">
        <section className="space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e5e5e5] bg-[#f4f7f7] px-3 py-1 text-[12px] font-semibold text-[#3a3b3c]">
              <span className="size-1.5 rounded-full bg-[#00bbcb]" />
              Private Operations Workspace
            </span>
            <h1 className="font-sora text-[32px] leading-[1.12] tracking-[-0.03em] text-[#151515] sm:text-[40px]">
              Sign in to manage shipments and recovery approvals.
            </h1>
            <p className="max-w-[460px] text-[15px] leading-[1.6] text-[#646567]">
              Create a dedicated workspace for your logistics team or sign in to
              an existing account. Every shipment, run history, and approval
              record is isolated to your workspace.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="rounded-[18px] border border-[#f0f0f0] bg-[#fbfbfb] p-5">
              <div className="mb-3 flex size-9 items-center justify-center rounded-[12px] bg-[#eeffff] text-[#006772]">
                <ShieldCheck className="size-4.5" aria-hidden="true" />
              </div>
              <h2 className="font-sora text-[15px] text-[#151515]">
                Server-enforced sessions
              </h2>
              <p className="mt-1 text-[13.5px] leading-[1.55] text-[#646567]">
                Workspace roles and session cookies are assigned and verified
                server-side with no browser-stored secrets.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#f0f0f0] bg-[#fbfbfb] p-5">
              <div className="mb-3 flex size-9 items-center justify-center rounded-[12px] bg-[#fff7e0] text-[#7a4200]">
                <Building2 className="size-4.5" aria-hidden="true" />
              </div>
              <h2 className="font-sora text-[15px] text-[#151515]">
                Explore without an account
              </h2>
              <p className="mt-1 text-[13.5px] leading-[1.55] text-[#646567]">
                Open the seeded demo workspace to inspect six reference
                scenarios and deterministic SLA cost comparisons.
              </p>
            </div>
          </div>

          <div className="rounded-[18px] border border-[#e5e5e5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-sora text-[15px] text-[#151515]">
                  Want to inspect the tool first?
                </h2>
                <p className="mt-0.5 text-[13px] text-[#646567]">
                  The demo workspace requires no sign-in and uses six seeded
                  examples.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#dbdbdb] bg-white px-4 text-[13px] font-semibold text-[#151515] transition-colors hover:bg-[#f4f7f7]"
              >
                Explore demo workspace
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="rounded-[18px] border border-[#e5e5e5] bg-white p-6 sm:p-8">
          {checkingSession ? (
            <div className="flex min-h-[320px] items-center justify-center text-[14px] text-[#646567]">
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
              Checking active session…
            </div>
          ) : !storageConfigured && !currentUser ? (
            <div className="space-y-5 py-2">
              <div
                role="alert"
                className="flex items-start gap-3 rounded-[14px] border border-[#eaa700]/45 bg-[#fff7e0] p-4 text-[13.5px] text-[#7a4200]"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-[#151515]">
                    Database storage is not configured
                  </p>
                  <p className="mt-1 leading-[1.55]">
                    Private workspaces and native account sign-in require{" "}
                    <code className="font-mono text-[12px]">MONGODB_URI</code>{" "}
                    to be configured on the server.
                  </p>
                </div>
              </div>

              <p className="text-[14px] leading-[1.6] text-[#646567]">
                You can still explore all six seeded operational scenarios,
                deterministic SLA cost comparisons, and the recovery console in
                demo mode.
              </p>

              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#000000] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#151515]"
                >
                  Explore demo workspace
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => void loadSession()}
                  className="inline-flex h-11 items-center rounded-full border border-[#dbdbdb] bg-white px-5 text-[14px] font-medium text-[#151515] hover:bg-[#f4f7f7]"
                >
                  Retry check
                </button>
              </div>
            </div>
          ) : currentUser ? (
            <div className="space-y-6 py-2">
              <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#00bbcb]/35 bg-[#eeffff] px-3 py-1 text-[12px] font-semibold text-[#006772]">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Signed in
              </div>
              <div>
                <h2 className="font-sora text-[24px] text-[#151515]">
                  {currentUser.name}
                </h2>
                <p className="mt-1 text-[14px] text-[#646567]">
                  {currentUser.email} ·{" "}
                  <span className="capitalize font-medium text-[#151515]">
                    {currentUser.role}
                  </span>
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#f34a60]/40 bg-[#ffeeee] px-4 py-3 text-[13px] font-medium text-[#8e0b29]"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#000000] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#151515]"
                >
                  Open dashboard
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleLogout()}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#dbdbdb] bg-white px-5 text-[14px] font-medium text-[#151515] transition-colors hover:bg-[#f4f7f7] disabled:opacity-60"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mb-6 grid grid-cols-2 rounded-full border border-[#e5e5e5] bg-[#f4f7f7] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`h-9 rounded-full text-[13.5px] font-semibold transition-colors ${
                    mode === "login"
                      ? "bg-white text-[#151515] shadow-xs"
                      : "text-[#646567] hover:text-[#151515]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`h-9 rounded-full text-[13.5px] font-semibold transition-colors ${
                    mode === "register"
                      ? "bg-white text-[#151515] shadow-xs"
                      : "text-[#646567] hover:text-[#151515]"
                  }`}
                >
                  Create workspace
                </button>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="mb-5 rounded-[12px] border border-[#f34a60]/40 bg-[#ffeeee] px-4 py-3 text-[13px] font-medium text-[#8e0b29]"
                >
                  {error}
                </div>
              ) : null}

              <form
                onSubmit={handleFormSubmit}
                className="space-y-4"
                noValidate
              >
                {mode === "register" ? (
                  <>
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="mb-1.5 block text-[13px] font-semibold text-[#151515]"
                      >
                        Full name
                      </label>
                      <Input
                        id="auth-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        autoComplete="name"
                        placeholder="Jordan Patel"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="h-11 w-full rounded-[12px] border border-[#dbdbdb] bg-white px-3.5 text-[14px] text-[#151515] placeholder:text-[#999] focus:border-[#151515] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-workspace"
                        className="mb-1.5 block text-[13px] font-semibold text-[#151515]"
                      >
                        Workspace name
                      </label>
                      <Input
                        id="auth-workspace"
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        autoComplete="organization"
                        placeholder="North Sea Logistics Ops"
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        className="h-11 w-full rounded-[12px] border border-[#dbdbdb] bg-white px-3.5 text-[14px] text-[#151515] placeholder:text-[#999] focus:border-[#151515] focus:outline-none"
                      />
                    </div>
                  </>
                ) : null}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-[13px] font-semibold text-[#151515]"
                  >
                    Work email
                  </label>
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="ops@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-[12px] border border-[#dbdbdb] bg-white px-3.5 text-[14px] text-[#151515] placeholder:text-[#999] focus:border-[#151515] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-[13px] font-semibold text-[#151515]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={mode === "register" ? 8 : 1}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      placeholder={
                        mode === "login"
                          ? "Enter your password"
                          : "At least 8 characters"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 w-full rounded-[12px] border border-[#dbdbdb] bg-white pr-11 pl-3.5 text-[14px] text-[#151515] placeholder:text-[#999] focus:border-[#151515] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute inset-y-0 right-1 flex w-9 items-center justify-center text-[#646567] hover:text-[#151515]"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#000000] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#151515] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      {mode === "login" ? "Signing in…" : "Creating workspace…"}
                    </>
                  ) : mode === "login" ? (
                    "Sign in"
                  ) : (
                    "Create workspace & sign in"
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-[13px] text-[#646567]">
                {mode === "login" ? (
                  <>
                    New to Reroute?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("register");
                        setError(null);
                      }}
                      className="font-semibold text-[#151515] underline-offset-4 hover:underline"
                    >
                      Create a workspace
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("login");
                        setError(null);
                      }}
                      className="font-semibold text-[#151515] underline-offset-4 hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
