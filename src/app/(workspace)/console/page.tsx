import type { Metadata } from 'next';
import { Workspace } from '@/components/workspace/Workspace';

export const metadata: Metadata = {
  title: 'Recovery Console — Reroute',
  description:
    'Run shipment recovery analysis over HTTP MCP tools, inspect cost and ETA trade-offs, and approve simulated bookings.',
};

export default async function ConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string; run?: string; auto?: string }>;
}) {
  const params = await searchParams;
  return (
    <Workspace
      initialScenarioId={params.scenario}
      initialRunId={params.run}
      autoStart={params.auto === "preview" || params.auto === "live" ? params.auto : undefined}
    />
  );
}
