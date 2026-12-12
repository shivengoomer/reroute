import { randomBytes, randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { AUTH_COOKIE_NAME, hashPassword, hashSession, parseCookieValue } from "./auth";
import { workspaceUser } from "./workspace-identity";
import { database, type UserDoc } from "./database";
import { ServiceError } from "./http";
import { type AppUser } from "./saas-contracts";
import { type MemberRole } from "./workspace-access-contracts";
import { hasWorkspacePermission } from "./workspace-permissions";

async function recordAccessChange(actor: AppUser, message: string, session: ClientSession) {
  await (await database()).activity.insertOne({
    _id: randomUUID(), workspaceId: actor.workspaceId, kind: "workspace_access_changed",
    message, entityId: null, actor: actor.name, createdAt: new Date().toISOString(),
  }, { session });
}

export async function listWorkspaceAccess(actor: AppUser) {
  const db = await database();
  const account = await db.users.findOne({ _id: actor.id });
  if (!account) throw new ServiceError("Account not found.", 404);
  const memberships = [{ workspaceId: account.workspaceId, role: account.role }, ...(account.memberships ?? [])];
  const workspaces = await db.workspaces.find({ _id: { $in: memberships.map(({ workspaceId }) => workspaceId) } }).toArray();
  const available = workspaces.map((workspace) => ({
    id: workspace._id, name: workspace.settings.workspaceName,
    role: workspaceUser(account, workspace._id)?.role ?? "viewer",
  }));
  if (!hasWorkspacePermission(actor.role, "manage_settings")) return { workspaces: available, members: [], invitations: [] };
  const [users, invites] = await Promise.all([
    db.users.find({ $or: [{ workspaceId: actor.workspaceId }, { "memberships.workspaceId": actor.workspaceId }] }).sort({ name: 1 }).toArray(),
    db.workspaceInvites.find({ workspaceId: actor.workspaceId, expiresAt: { $gt: new Date() } }).sort({ expiresAt: -1 }).toArray(),
  ]);
  return {
    workspaces: available,
    members: users.flatMap((user) => workspaceUser(user, actor.workspaceId) ?? []),
    invitations: invites.map(({ _id, email, role, expiresAt }) => ({ id: _id, email, role, expiresAt: expiresAt.toISOString() })),
  };
}

export async function createWorkspaceInvite(actor: AppUser, email: string, role: MemberRole) {
  const db = await database();
  const token = randomBytes(32).toString("base64url");
  await db.client.withSession((session) => session.withTransaction(async () => {
    const account = await db.users.findOne({ email }, { session });
    if (account && workspaceUser(account, actor.workspaceId)) throw new ServiceError("This person already belongs to the workspace.", 409);
    await db.workspaceInvites.updateOne({ workspaceId: actor.workspaceId, email }, {
      $setOnInsert: { _id: randomUUID() },
      $set: { role, tokenHash: hashSession(token), expiresAt: new Date(Date.now() + 7 * 86400000) },
    }, { upsert: true, session });
    await recordAccessChange(actor, "Created a workspace invitation.", session);
  }));
  return token;
}

export async function revokeWorkspaceInvite(actor: AppUser, id: string) {
  const db = await database();
  await db.client.withSession((session) => session.withTransaction(async () => {
    const invite = await db.workspaceInvites.findOneAndDelete({ _id: id, workspaceId: actor.workspaceId }, { session });
    if (!invite) throw new ServiceError("Invitation not found.", 404);
    await recordAccessChange(actor, "Revoked a workspace invitation.", session);
  }));
}

export async function changeWorkspaceRole(actor: AppUser, id: string, role: MemberRole) {
  const db = await database();
  await db.client.withSession((session) => session.withTransaction(async () => {
    const account = await db.users.findOne({ _id: id }, { session });
    const member = account && workspaceUser(account, actor.workspaceId);
    if (!member) throw new ServiceError("Member not found.", 404);
    if (member.role !== "operator" && member.role !== "analyst") throw new ServiceError("Only staff and analyst roles can be changed here.", 403);
    if (member.role === role) return;
    if (account.workspaceId === actor.workspaceId) {
      await db.users.updateOne({ _id: id }, { $set: { role } }, { session });
    } else {
      await db.users.updateOne({ _id: id, "memberships.workspaceId": actor.workspaceId }, { $set: { "memberships.$.role": role } }, { session });
    }
    await recordAccessChange(actor, `Changed a member’s role to ${role}.`, session);
  }));
}

export async function switchWorkspace(request: Request, actor: AppUser, id: string) {
  const token = parseCookieValue(request.headers.get("cookie"), AUTH_COOKIE_NAME);
  const db = await database();
  const account = await db.users.findOne({ _id: actor.id });
  const selected = account && workspaceUser(account, id);
  if (!token || !selected || !(await db.workspaces.findOne({ _id: id }))) throw new ServiceError("Workspace not found.", 404);
  const updated = await db.sessions.updateOne({ _id: hashSession(token), userId: actor.id, expiresAt: { $gt: new Date() } }, { $set: { workspaceId: id } });
  if (!updated.matchedCount) throw new ServiceError("Sign in again to switch workspaces.", 401);
}

function inviteUnavailable() {
  return new ServiceError("This invitation has expired, was revoked, or has already been used.", 404);
}

export async function previewWorkspaceInvite(token: string) {
  const db = await database();
  const invite = await db.workspaceInvites.findOne({ tokenHash: hashSession(token), expiresAt: { $gt: new Date() } });
  if (!invite) throw inviteUnavailable();
  const workspace = await db.workspaces.findOne({ _id: invite.workspaceId });
  if (!workspace) throw inviteUnavailable();
  return { email: invite.email, role: invite.role, workspaceName: workspace.settings.workspaceName };
}

export async function acceptWorkspaceInvite(token: string, recipient: { user: AppUser } | { name: string; password: string }) {
  const db = await database();
  const salt = "user" in recipient ? "" : randomBytes(16).toString("hex");
  const passwordHash = "user" in recipient ? "" : await hashPassword(recipient.password, salt);
  return db.client.withSession((session) => session.withTransaction(async () => {
    const invite = await db.workspaceInvites.findOneAndDelete({ tokenHash: hashSession(token), expiresAt: { $gt: new Date() } }, { session });
    if (!invite) throw inviteUnavailable();
    if (!(await db.workspaces.findOne({ _id: invite.workspaceId }, { session }))) throw inviteUnavailable();
    const { email, workspaceId, role } = invite;
    let invitedUser: AppUser;
    if ("user" in recipient) {
      const account = await db.users.findOne({ _id: recipient.user.id, email }, { session });
      if (!account) throw new ServiceError("Sign in with the email address on the invitation.", 403);
      const membership = workspaceUser(account, workspaceId);
      if (membership) throw new ServiceError("You already belong to this workspace. Open it from Settings.", 409);
      await db.users.updateOne({ _id: account._id }, { $push: { memberships: { workspaceId, role } } }, { session });
      invitedUser = { id: account.id, name: account.name, email, workspaceId, role };
    } else {
      if (await db.users.findOne({ email }, { session })) throw new ServiceError("An account already uses this email. Sign in to accept your invitation.", 409);
      const id = randomUUID();
      const account: UserDoc = {
        _id: id, id, name: recipient.name, email, workspaceId, role, salt, passwordHash, createdAt: new Date().toISOString(),
      };
      await db.users.insertOne(account, { session });
      invitedUser = { id, name: account.name, email, role, workspaceId };
    }
    await recordAccessChange(invitedUser, "Accepted a workspace invitation.", session);
    return invitedUser;
  }));
}
