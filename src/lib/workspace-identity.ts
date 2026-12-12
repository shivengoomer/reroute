import type { UserDoc } from "./database";
import { type AppUser, userSchema } from "./saas-contracts";

export function workspaceUser(user: UserDoc, workspaceId = user.workspaceId): AppUser | null {
  if (user.workspaceId === workspaceId) return userSchema.parse(user);
  const membership = user.memberships?.find((entry) => entry.workspaceId === workspaceId);
  return membership ? userSchema.parse({ ...user, ...membership }) : null;
}
