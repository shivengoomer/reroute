'use client';

import * as React from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { cn } from '@/frontend/utils';

const NAV_LINKS = [
  { label: 'Story', href: '#story' },
  { label: 'Policy', href: '#policy' },
  { label: 'Workspace', href: '#workspace' },
  { label: 'FAQ', href: '#faq' },
] as const;

export function HeaderNav() {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-40 px-4">
      <div className="pointer-events-auto mx-auto max-w-[1024px]">
        <nav
          aria-label="Primary navigation"
          className="flex h-14 items-center justify-between rounded-full border border-[#e5e5e5] bg-white/85 px-4 sm:px-5 backdrop-blur-md shadow-[0_8px_24px_-8px_rgba(0,0,0,0.16)]"
        >
          <a
            href="#top"
            className="flex items-center gap-2.5 rounded-full py-1 pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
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
            <span className="font-sora text-[16px] tracking-[-0.01em] text-[#151515]">
              Reroute
            </span>
          </a>

          {/* Desktop links (>845px) */}
          <div className="hidden min-[846px]:flex items-center gap-6">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[14px] font-medium text-[#3a3b3c] transition-colors hover:text-[#151515] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#151515] rounded-sm"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <a
              href="#workspace"
              className="hidden min-[425px]:inline-flex h-9 items-center gap-1.5 rounded-full bg-[#151515] px-4 text-[14px] font-medium text-[#f9faf5] transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
            >
              Open workspace
              <ArrowUpRight className="size-3.5 opacity-80" aria-hidden="true" />
            </a>

            {/* Collapse toggle for <=845px */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex min-[846px]:hidden size-9 items-center justify-center rounded-full border border-[#e5e5e5] bg-white text-[#151515] transition-colors hover:bg-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
            >
              {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile menu panel */}
        <div
          className={cn(
            'min-[846px]:hidden mt-2 overflow-hidden rounded-[20px] border border-[#e5e5e5] bg-white/95 backdrop-blur-md shadow-[0_8px_24px_-8px_rgba(0,0,0,0.16)] transition-all duration-200',
            mobileOpen ? 'max-h-72 opacity-100 p-3' : 'max-h-0 opacity-0 pointer-events-none border-transparent p-0'
          )}
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#151515] hover:bg-[#f5f5f5]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="#workspace"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#151515] px-4 text-[14px] font-medium text-[#f9faf5]"
            >
              Open workspace
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
