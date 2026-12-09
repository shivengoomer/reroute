import type { Metadata } from 'next';
import { DashboardView } from '@/components/workspace/DashboardView';

export const metadata: Metadata = {
  title: 'Dashboard — Reroute',
  description:
    'Operational overview of delayed shipments, SLA risk exposure, pending reroute approvals, and recent agent runs.',
};

export default function DashboardPage() {
  return <DashboardView />;
}
