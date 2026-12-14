"use client";

import { toast } from "sonner";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { ArrowRight, Copy, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { fetchJson } from "@/frontend/saas-api";
import { type accessActionSchema, inviteTokenSchema, memberRoleSchema, roleLabel, workspaceAccessSchema } from "@/lib/workspace-access-contracts";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";
import { useWorkspace } from "./WorkspaceProvider";

const okSchema = z.object({ ok: z.literal(true) });
const inviteResult = z.object({ token: inviteTokenSchema });

function accessRequest<T>(action: z.infer<typeof accessActionSchema>, schema: z.ZodType<T>) {
  return fetchJson("/api/workspace/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  }, schema);
}

function fetchWorkspaceAccess(signal?: AbortSignal) {
  return fetchJson("/api/workspace/access", { signal }, workspaceAccessSchema);
}

export function WorkspaceAccessPanel() {
  const { user } = useWorkspace();
  const canManage = hasWorkspacePermission(user?.role, "manage_settings");
  const [access, setAccess] = useState<z.infer<typeof workspaceAccessSchema>>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const accountId = user?.id;
  const workspaceId = user?.workspaceId;

  useEffect(() => {
    if (!accountId || !workspaceId) return;
    const controller = new AbortController();
    void fetchWorkspaceAccess(controller.signal).then((data) => {
      if (!controller.signal.aborted) setAccess(data);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load workspace access.");
    });
    return () => controller.abort();
  }, [accountId, workspaceId]);

  async function load() {
    setAccess(await fetchWorkspaceAccess());
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try { await action(); }
    catch (err) {
      const message = err instanceof Error ? err.message : "Could not update workspace access.";
      setError(message);
      toast.error(message);
    }
    finally { setBusy(false); }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    void run(async () => {
      const result = await accessRequest({
        action: "invite", email: String(fields.get("email")), role: memberRoleSchema.parse(fields.get("role")),
      }, inviteResult);
      setLink(new URL(`/join#${result.token}`, window.location.origin).href);
      setStatus("Invitation created. Share the link privately with the recipient.");
      toast.success("Invitation link created.");
      form.reset();
      await load();
    });
  }

  if (!user) return null;
  return (
    <section aria-labelledby="workspace-access-heading" className="space-y-4 rounded-xl border bg-card p-4 text-card-foreground sm:p-6">
      <div>
        <h2 id="workspace-access-heading" className="text-lg font-semibold">Workspace access</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {canManage ? "Invite staff and analysts to work on cases in this workspace." : `You're signed in as ${roleLabel[user.role]} in this workspace.`}
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      {!access && !error && <p role="status" className="text-sm text-muted-foreground">Loading workspace access…</p>}
      {!access && error && <Button type="button" variant="outline" onClick={() => void run(() => load())}>Retry</Button>}
      {access && access.workspaces.length > 1 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Your workspaces</h3>
          {access.workspaces.map((workspace) => (
            <div key={workspace.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-2 text-sm">
              <span>{workspace.name} <span className="text-muted-foreground">· {roleLabel[workspace.role]}</span></span>
              {workspace.id === user.workspaceId ? <span className="text-xs text-muted-foreground">Current workspace</span> : (
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(async () => {
                  await accessRequest({ action: "switch", id: workspace.id }, okSchema);
                  // Reload the workspace provider after the session changes its tenant.
                  window.location.assign(new URL("/dashboard", window.location.origin));
                })}>Open <ArrowRight aria-hidden="true" /></Button>
              )}
            </div>
          ))}
        </div>
      )}
      {canManage && access && (
        <>
          <form onSubmit={invite} className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:items-end">
            <div className="space-y-1.5">
              <label htmlFor="workspace-invite-email" className="text-sm font-medium">Email address</label>
              <Input id="workspace-invite-email" name="email" autoComplete="off" type="email" required maxLength={254} placeholder="name@company.com" disabled={busy} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="workspace-invite-role" className="text-sm font-medium">Role</label>
              <NativeSelect id="workspace-invite-role" name="role" disabled={busy}>
                <option value="operator">Staff</option>
                <option value="analyst">Analyst</option>
              </NativeSelect>
            </div>
            <Button type="submit" disabled={busy} className="w-full sm:w-auto"><UserPlus aria-hidden="true" /> Create invite link</Button>
          </form>
          {link && (
            <div className="space-y-2 rounded-lg border p-3">
              <label htmlFor="workspace-invite-link" className="text-sm font-medium">Private invitation link</label>
              <div className="flex flex-wrap gap-2">
                <Input id="workspace-invite-link" readOnly value={link} className="min-w-0 flex-1" onFocus={(event) => event.currentTarget.select()} />
                <Button type="button" variant="outline" onClick={() => void run(async () => {
                  await navigator.clipboard.writeText(link);
                  setStatus("Invitation link copied.");
                  toast.success("Invitation link copied.");
                })}><Copy aria-hidden="true" /> Copy link</Button>
              </div>
              <p className="text-xs text-muted-foreground">One use. Expires after seven days.</p>
            </div>
          )}
          {access.invitations.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Pending invitations</h3>
              <p className="text-xs text-muted-foreground">Create a new link for the same email to replace its previous link.</p>
              {access.invitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
                  <span className="break-all">{invitation.email} · {roleLabel[invitation.role]}</span>
                  <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={`Revoke invitation for ${invitation.email}`} onClick={() => void run(async () => {
                    await accessRequest({ action: "revoke", id: invitation.id }, okSchema);
                    setLink("");
                    setStatus("Invitation revoked.");
                    toast.success("Invitation revoked.");
                    await load();
                  })}>Revoke</Button>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Workspace members</h3>
            <ul className="divide-y rounded-lg border px-3">
              {access.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{member.name}{member.id === user.id ? " (you)" : ""}</p>
                    <p className="break-all text-xs text-muted-foreground">{member.email}</p>
                  </div>
                  {member.role === "operator" || member.role === "analyst" ? (
                    <NativeSelect aria-label={`Role for ${member.email}`} value={member.role} disabled={busy} onChange={(event) => {
                      const role = memberRoleSchema.parse(event.target.value);
                      void run(async () => {
                        await accessRequest({ action: "change_role", id: member.id, role }, okSchema);
                        setStatus(`Role updated for ${member.email}.`);
                        toast.success("Workspace role updated.");
                        await load();
                      });
                    }}>
                      <option value="operator">Staff</option>
                      <option value="analyst">Analyst</option>
                    </NativeSelect>
                  ) : <span className="text-muted-foreground">{roleLabel[member.role]}</span>}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
