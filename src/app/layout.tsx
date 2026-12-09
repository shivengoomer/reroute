import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/sora';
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
      <body className="min-h-screen bg-white text-[#3a3b3c] antialiased selection:bg-[#eeffff] selection:text-[#151515]">
        <TooltipProvider delayDuration={180}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
