import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { TooltipProvider } from '@/components/ui/tooltip';

export const metadata: Metadata = {
  title: 'Reroute — Shipment Recovery & SLA Tradeoff Agent',
  description:
    'Compare shipment routes, delivery times, and late penalties. Review the trade-offs and approve the next move.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-[#454245] antialiased selection:bg-[#f9f0ff] selection:text-[#1d1d1d]">
        <TooltipProvider delayDuration={180}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
