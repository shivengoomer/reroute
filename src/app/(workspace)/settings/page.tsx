import type { Metadata } from 'next';
import { SettingsView } from '@/components/workspace/SettingsView';

export const metadata: Metadata = {
  title: 'Settings — Reroute',
  description:
    'Configure workspace identity, display timezone, and default SLA contract parameters.',
};

export default function SettingsPage() {
  return <SettingsView />;
}
