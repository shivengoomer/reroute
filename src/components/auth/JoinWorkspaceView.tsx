"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchJson, loginUser, logoutUser } from "@/frontend/saas-api";
import { userSchema, type AppUser } from "@/lib/saas-contracts";
import { invitationPreviewSchema, inviteTokenSchema, roleLabel } from "@/lib/workspace-access-contracts";
import { z } from "zod";

const userResponse = z.object({ user: userSchema });
const oauthResponse = z.object({ url: z.url().refine((url) => new URL(url).origin === "https://accounts.google.com") });
const pendingInviteKey = "reroute:google-invite";
const googleErrors: Record<string, string> = {
  "wrong-account": "Choose the Google account that matches the invited email address.",
  "use-password": "This email already uses a Reroute password. Sign in with that password to join.",
  retry: "Google sign-in did not finish. Try again or continue with email.",
};

function inviteRequest<T>(body: object, schema: z.ZodType<T>, signal?: AbortSignal) {
  return fetchJson("/api/invites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }, schema);
}

export function JoinWorkspaceView({ signedIn, googleEnabled }: { signedIn: AppUser | null; googleEnabled: boolean }) {
  const [invite, setInvite] = useState<{ token: string; details: z.infer<typeof invitationPreviewSchema> }>();
  const [mode, setMode] = useState<"choose" | "register" | "login">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [account, setAccount] = useState(signedIn);

  useEffect(() => {
    const controller = new AbortController();
    const currentUrl = new URL(window.location.href);
    const googleError = currentUrl.searchParams.get("google");
    async function load() {
      try {
        let fragment = window.location.hash.slice(1);
        if (!fragment && googleError) {
          fragment = sessionStorage.getItem(pendingInviteKey) ?? "";
          if (inviteTokenSchema.safeParse(fragment).success) {
            currentUrl.hash = fragment;
            window.history.replaceState(window.history.state, "", currentUrl);
            sessionStorage.removeItem(pendingInviteKey);
          }
        }
        const token = inviteTokenSchema.parse(fragment);
        const details = await inviteRequest({ action: "inspect", token }, invitationPreviewSchema, controller.signal);
        if (controller.signal.aborted) return;
        if (googleError) window.history.replaceState(window.history.state, "", `/join#${token}`);
        setInvite({ token, details });
        if (googleError && Object.hasOwn(googleErrors, googleError)) {
          setError(googleErrors[googleError]);
          if (googleError === "use-password") setMode("login");
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof z.ZodError ? "Open the complete invitation link from your manager." : err instanceof Error ? err.message : "Could not load the invitation.");
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invite || busy) return;
    setBusy(true);
    setError("");
    const fields = new FormData(event.currentTarget);
    try {
      if (!account && mode === "register") {
        await inviteRequest({
          action: "register", token: invite.token, name: String(fields.get("name")), password: String(fields.get("password")),
        }, userResponse);
      } else {
        if (!account || account.email !== invite.details.email) {
          const result = await loginUser({ email: invite.details.email, password: String(fields.get("password")) });
          setAccount(result);
        }
        await inviteRequest({ action: "join", token: invite.token }, userResponse);
      }
      window.location.replace("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not accept the invitation.";
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    if (!invite || busy) return;
    setError("");
    setBusy(true);
    try {
      const { url } = await inviteRequest({ action: "google", token: invite.token }, oauthResponse);
      sessionStorage.setItem(pendingInviteKey, invite.token);
      window.location.assign(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start Google sign-in.";
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }

  async function signOutToRegister() {
    setBusy(true);
    setError("");
    try {
      await logoutUser();
      setAccount(null);
      setMode("register");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not sign out.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const matchingAccount = account?.email === invite?.details.email && Boolean(account);
  const showForm = matchingAccount || mode !== "choose";
  const registering = !account && mode === "register";
  return (
    <main className="workspace-paper grid min-h-screen place-items-center px-4 py-10">
      <section className="w-full max-w-md space-y-4 rounded-xl border bg-card p-5 text-card-foreground sm:p-7">
        <Link href="/" className="text-sm font-semibold">Reroute</Link>
        <h1 className="text-2xl font-semibold">{invite ? `Join ${invite.details.workspaceName}` : "Workspace invitation"}</h1>
        {!invite && !error && <div className="space-y-3">
          <p role="status" className="text-sm text-muted-foreground">Checking your invitation…</p>
          <div aria-hidden="true" className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {invite && (
          <>
            <p className="text-sm text-muted-foreground">You have been invited as <strong>{roleLabel[invite.details.role]}</strong>.</p>
            <div className="space-y-1.5">
              <label htmlFor="join-email" className="text-sm font-medium">Invited email address</label>
              <Input id="join-email" type="email" value={invite.details.email} readOnly />
            </div>
            {account && !matchingAccount && (
              <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                Signed in as <strong className="break-all">{account.email}</strong>. Switch to the invited account to join.
              </p>
            )}
            {!matchingAccount && googleEnabled && (
              <Button type="button" variant="outline" disabled={busy} className="w-full" onClick={() => void continueWithGoogle()}>
                {account ? "Switch Google account" : "Continue with Google"} <ArrowRight aria-hidden="true" />
              </Button>
            )}
            {showForm && <form onSubmit={(event) => void accept(event)} className="space-y-4">
              {registering && (
                <div className="space-y-1.5">
                  <label htmlFor="join-name" className="text-sm font-medium">Your name</label>
                  <Input id="join-name" name="name" autoComplete="name" minLength={2} maxLength={80} required />
                </div>
              )}
              {!matchingAccount && (
                <div className="space-y-1.5">
                  <label htmlFor="join-password" className="text-sm font-medium">Password</label>
                  <Input id="join-password" name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 12 : undefined} maxLength={128} required />
                  {registering && <p className="text-xs text-muted-foreground">Use at least 12 characters.</p>}
                </div>
              )}
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Joining workspace…" : matchingAccount ? "Accept invitation" : registering ? "Create account and join" : "Sign in and join"} <ArrowRight aria-hidden="true" />
              </Button>
            </form>}
            {!matchingAccount && (
              <div className="flex flex-wrap gap-2">
                {mode !== "login" && (
                  <Button type="button" variant="link" size="sm" disabled={busy} onClick={() => { setError(""); setMode("login"); }}>
                    Sign in with password
                  </Button>
                )}
                {account ? (
                  <Button type="button" variant="link" size="sm" disabled={busy} onClick={() => void signOutToRegister()}>
                    Sign out to create an account
                  </Button>
                ) : mode !== "register" && (
                  <Button type="button" variant="link" size="sm" disabled={busy} onClick={() => { setError(""); setMode("register"); }}>
                    Create an account with email
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {!invite && error && <Button asChild variant="outline"><Link href="/login">Go to sign in</Link></Button>}
      </section>
    </main>
  );
}
