import type { Metadata } from 'next';
import { ApprovalsView } from '@/components/workspace/ApprovalsView';

export const metadata: Metadata = {
  title: 'Approvals — Reroute',
  description:
    'Review or reject live shipment reroute proposals awaiting explicit human approval.',
};

export default function ApprovalsPage() {
  return <ApprovalsView />;
}
