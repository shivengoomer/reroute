import type { Metadata } from 'next';
import { ChecksView } from '@/components/workspace/ChecksView';

export const metadata: Metadata = {
  title: 'Checks — Reroute',
  description:
    'Inspect live database, model, MCP, and observability readiness checks.',
};

export default function ChecksPage() {
  return <ChecksView />;
}
