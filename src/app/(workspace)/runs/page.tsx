import type { Metadata } from 'next';
import { RunsListView } from '@/components/workspace/RunsListView';

export const metadata: Metadata = {
  title: 'Runs — Reroute',
  description:
    'Inspect recorded shipment recovery runs, model decisions, token usage, and bookings.',
};

export default function RunsPage() {
  return <RunsListView />;
}
