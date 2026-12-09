import type { Metadata } from 'next';
import { ShipmentsListView } from '@/components/workspace/ShipmentsListView';

export const metadata: Metadata = {
  title: 'Shipments — Reroute',
  description:
    'Browse, filter, create, and inspect shipment recovery cases and candidate carrier quotes.',
};

export default function ShipmentsPage() {
  return <ShipmentsListView />;
}
