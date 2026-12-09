import type { Metadata } from 'next';
import { ShipmentForm } from '@/components/workspace/ShipmentForm';

export const metadata: Metadata = {
  title: 'New Shipment — Reroute',
  description:
    'Create a private shipment recovery case with SLA contract terms and candidate alternate routes.',
};

export default function NewShipmentPage() {
  return <ShipmentForm mode="create" />;
}
