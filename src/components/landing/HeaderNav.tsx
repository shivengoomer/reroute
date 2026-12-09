'use client';

import * as React from 'react';
import { Menu, X } from 'lucide-react';
import { cn } from '@/frontend/utils';

const NAV_LINKS = [
  { label: 'Story', href: '#story' },
  { label: 'Policy', href: '#policy' },
  { label: 'Workspace', href: '#workspace' },
  { label: 'FAQ', href: '#faq' },
] as const;

export function HeaderNav() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 846) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 border-b transition-colors duration-200',
        scrolled || mobileOpen
          ? 'border-[#e5e5e5] bg-white/90 backdrop-blur-md'
          : 'border-[#151515]/8 bg-transparent'
      )}
    >
      <div className="mx-auto flex h-16 md:h-[76px] max-w-[1440px] items-center justify-between gap-4 px-4 md:px-12">
        <a
          href="#top"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-center gap-2.5 rounded-sm py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#151515]"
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
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden min-[846px]:flex items-center gap-8"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-sm text-[14px] font-medium text-[#3a3b3c] transition-colors hover:text-[#151515] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#151515]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href="#workspace"
            className="hidden min-[400px]:inline-flex h-9 items-center justify-center rounded-full bg-[#151515] px-4 text-[13px] md:text-[14px] font-medium text-[#f9faf5] transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
          >
            Try a shipment
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-[846px]:hidden size-9 items-center justify-center rounded-full border border-[#e5e5e5] bg-white/90 text-[#151515] transition-colors hover:bg-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
          >
            {mobileOpen ? (
              <X className="size-4" aria-hidden="true" />
            ) : (
              <Menu className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="min-[846px]:hidden border-t border-[#ececec] bg-white/95 px-4 pt-2 pb-4 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-2 py-2.5 text-[15px] font-medium text-[#151515] transition-colors hover:bg-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="#workspace"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-[#151515] px-4 text-[14px] font-medium text-[#f9faf5] transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515]"
            >
              Try a shipment
            </a>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
