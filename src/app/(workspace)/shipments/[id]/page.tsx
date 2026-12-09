import type { Metadata } from 'next';
import { ShipmentDetailView } from '@/components/workspace/ShipmentDetailView';

export const metadata: Metadata = {
  title: 'Shipment Case — Reroute',
  description:
    'Inspect shipment SLA exposure, untrusted carrier notes, candidate routes, and recovery runs.',
};

export default async function ShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShipmentDetailView shipmentId={decodeURIComponent(id)} />;
}
