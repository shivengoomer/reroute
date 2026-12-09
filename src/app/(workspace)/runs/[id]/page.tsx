import type { Metadata } from 'next';
import { RunDetailView } from '@/components/workspace/RunDetailView';

export const metadata: Metadata = {
  title: 'Run Detail — Reroute',
  description:
    'Inspect structured decision rationale, tool evidence, cost comparisons, and booking status.',
};

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RunDetailView runId={decodeURIComponent(id)} />;
}
