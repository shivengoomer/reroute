import type { Metadata } from 'next';
import { ShipmentForm } from '@/components/workspace/ShipmentForm';

export const metadata: Metadata = {
  title: 'Edit Shipment — Reroute',
  description:
    'Update shipment schedule, SLA contract rates, or candidate carrier routes.',
};

export default async function EditShipmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShipmentForm mode="edit" shipmentId={decodeURIComponent(id)} />;
}
