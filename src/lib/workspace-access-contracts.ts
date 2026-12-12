import { z } from "zod";
import { userSchema } from "./saas-contracts";

export const memberRoleSchema = z.enum(["operator", "analyst"]);
export type MemberRole = z.infer<typeof memberRoleSchema>;
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid invitation link.");
export const accessActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), email: z.string().trim().toLowerCase().pipe(z.email()), role: memberRoleSchema }).strict(),
  z.object({ action: z.literal("revoke"), id: z.uuid() }).strict(),
  z.object({ action: z.literal("change_role"), id: z.string().min(1).max(100), role: memberRoleSchema }).strict(),
  z.object({ action: z.literal("switch"), id: z.string().min(1).max(100) }).strict(),
]);
export const inviteActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("inspect"), token: inviteTokenSchema }).strict(),
  z.object({ action: z.literal("google"), token: inviteTokenSchema }).strict(),
  z.object({ action: z.literal("join"), token: inviteTokenSchema }).strict(),
  z.object({ action: z.literal("register"), token: inviteTokenSchema, name: z.string().trim().min(2).max(80), password: z.string().min(12).max(128) }).strict(),
]);
export const workspaceAccessSchema = z.object({
  workspaces: z.array(z.object({ id: z.string(), name: z.string(), role: userSchema.shape.role })),
  members: z.array(userSchema),
  invitations: z.array(z.object({ id: z.string(), email: z.email(), role: memberRoleSchema, expiresAt: z.iso.datetime() })),
});
export const invitationPreviewSchema = z.object({
  email: z.email(),
  role: memberRoleSchema,
  workspaceName: z.string(),
});
export const roleLabel = { operator: "Staff", analyst: "Analyst", manager: "Manager", viewer: "Viewer" } as const;
