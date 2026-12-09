import type { Metadata } from 'next';
import { ActivityView } from '@/components/workspace/ActivityView';

export const metadata: Metadata = {
  title: 'Activity — Reroute',
  description:
    'Workspace audit trail and JSON/CSV export for shipment, run, and approval events.',
};

export default function ActivityPage() {
  return <ActivityView />;
}
