import { currentUser } from "@/lib/auth-session";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/frontend/safe-values";
import { WorkspaceProvider } from '@/components/workspace/WorkspaceProvider';
import { AppShell } from '@/components/workspace/AppShell';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  if(!user) redirect(`/login?next=${encodeURIComponent(safeNextPath((await headers()).get("x-reroute-path")))}`);
  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
