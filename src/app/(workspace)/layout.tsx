import { WorkspaceProvider } from '@/components/workspace/WorkspaceProvider';
import { AppShell } from '@/components/workspace/AppShell';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
