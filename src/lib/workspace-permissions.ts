import type { AppUser } from "./saas-contracts";

export type WorkspacePermission = "write" | "approve" | "manage_settings";

export function hasWorkspacePermission(
  role: AppUser["role"] | undefined,
  permission: WorkspacePermission,
) {
  if (role === "manager") return true;
  return permission === "write" && (role === "analyst" || role === "operator");
}
