import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'Overview', href: '/#top' },
  { label: 'Policy', href: '/#policy' },
  { label: 'Console', href: '/console' },
  { label: 'Evals', href: '/evals' },
  { label: 'Sign in', href: '/login' },
] as const;

export function ClosingAndFooter() {
  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-16 md:px-12 md:pb-24">
        <div className="paper-band px-6 py-16 text-center sm:px-12 sm:py-24">
          <div className="relative z-10 mx-auto max-w-[640px]">
            <h2 className="font-sora text-[36px] sm:text-[48px] md:text-[56px] leading-[1.06] tracking-[-0.025em] text-[#151515]">
              A clearer next move.
            </h2>
            <p className="mx-auto mt-4 max-w-[460px] text-[15px] sm:text-[16px] leading-[1.6] text-[#646567]">
              Compare arrival times, late penalties, and total costs across six sample
              disruptions before you approve anything.
            </p>
            <div className="mt-8">
              <Link
                href="/console"
                className="cta-primary-pill inline-flex h-12 items-center justify-center gap-2 px-7 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
              >
                Open console
                <ArrowUpRight className="size-4 opacity-80" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#f0f0f0] bg-white pt-14 pb-12">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 md:flex-row md:items-start md:justify-between md:px-12">
          <div className="max-w-[360px]">
            <Link
              href="/#top"
              className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#151515]"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#151515]">
                <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                  <path
                    d="M6 22C11 22 11.5 10 17.5 10H24"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M21 7L25 10L21 13"
                    stroke="#01d7e4"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
                </svg>
              </span>
              <span className="font-sora text-[16px] tracking-[-0.015em] text-[#151515]">
                Reroute
              </span>
            </Link>
            <p className="mt-3 text-[14px] leading-[1.6] text-[#646567]">
              Shipment recovery and SLA trade-off analysis built to keep the final booking
              decision with you.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-7 gap-y-3 pt-1"
          >
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-sm text-[14px] font-medium text-[#646567] transition-colors hover:text-[#151515] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#151515]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mx-auto mt-10 flex max-w-[1440px] flex-col gap-2 border-t border-[#f0f0f0] px-4 pt-6 text-[13px] text-[#646567] sm:flex-row sm:items-center sm:justify-between md:px-12">
          <p>
            Seeded carrier quotes and simulated confirmations are sample data; no live freight
            bookings occur.
          </p>
          <p>Read-only MCP analysis; server-checked explicit approval required to book.</p>
        </div>
      </footer>
    </>
  );
}
