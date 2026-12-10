'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ChevronDown,
  Clock,
  FileText,
  KeyRound,
  Lock,
  Menu,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type MegaKey = 'scenarios' | 'tools' | 'workflows';

type MegaItem = {
  title: string;
  desc: string;
  href: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
};

const MEGA_DATA: Record<
  MegaKey,
  {
    summary: string;
    ctaLabel: string;
    ctaHref: string;
    items: MegaItem[];
  }
> = {
  scenarios: {
    summary: 'Six deterministic edge cases with integer-cent policy checks.',
    ctaLabel: 'Open console',
    ctaHref: '/console',
    items: [
      {
        title: 'Express Air',
        desc: 'Beat 4-day delay and save $2,200 vs hold',
        href: '/console?scenario=express',
        badge: 'Reroute',
        icon: Route,
      },
      {
        title: 'On-Time Hold',
        desc: 'Current lane meets SLA; skip extra spend',
        href: '/console?scenario=hold',
        badge: 'Hold',
        icon: Clock,
      },
      {
        title: 'Budget Guard',
        desc: 'Escalate when all options exceed cap',
        href: '/console?scenario=budget',
        badge: 'Escalate',
        icon: ShieldAlert,
      },
      {
        title: 'Injection Shield',
        desc: 'Quarantine untrusted carrier-note prompts',
        href: '/console?scenario=injection',
        badge: 'Safe',
        icon: ShieldCheck,
      },
      {
        title: 'Transient Retry',
        desc: 'Recover cleanly from a 1st-attempt timeout',
        href: '/console?scenario=failure',
        badge: 'Retry',
        icon: Sparkles,
      },
      {
        title: 'Priority Tie-Break',
        desc: 'Pick faster ETA on equal total cost',
        href: '/console?scenario=priority',
        badge: 'Priority',
        icon: Activity,
      },
    ],
  },
  tools: {
    summary: 'Strict separation between 6 read-only tools and 1 gated booking tool.',
    ctaLabel: 'API health',
    ctaHref: '/api/health',
    items: [
      {
        title: 'estimate_cost',
        desc: 'Deterministic integer-cent policy math',
        href: '/console?scenario=express',
        badge: 'Read',
        icon: BarChart3,
      },
      {
        title: 'search_alternate_routes',
        desc: 'Fetch seeded carrier quotes & ETAs',
        href: '/console?scenario=failure',
        badge: 'Read',
        icon: Route,
      },
      {
        title: 'check_carrier_status',
        desc: 'Inspect disruption & untrusted note',
        href: '/console?scenario=injection',
        badge: 'Read',
        icon: ShieldAlert,
      },
      {
        title: 'book_reroute',
        desc: 'Requires signed exact-price approval token',
        href: '/approvals',
        badge: 'Book-only',
        icon: Lock,
      },
    ],
  },
  workflows: {
    summary: 'Dedicated pages for intake, investigation, approvals, and evals.',
    ctaLabel: 'Dashboard',
    ctaHref: '/dashboard',
    items: [
      {
        title: 'Operations Dashboard',
        desc: 'Active shipments, SLA exposure & quick start',
        href: '/dashboard',
        icon: Activity,
      },
      {
        title: 'Recovery Console',
        desc: 'Live MCP tool timeline & approval modal',
        href: '/console',
        icon: Sparkles,
      },
      {
        title: 'Shipments & Intake',
        desc: 'Import PDF, CSV, or JSON case facts',
        href: '/shipments/new',
        icon: FileText,
      },
      {
        title: 'Recorded Evals',
        desc: '6/6 scenario benchmarks & latency charts',
        href: '/evals',
        icon: BarChart3,
      },
      {
        title: 'Approval Queue',
        desc: 'Review signed exact-price recovery moves',
        href: '/approvals',
        icon: ShieldCheck,
      },
      {
        title: 'Operator Auth',
        desc: 'Sign in, register, or switch workspace',
        href: '/login',
        icon: KeyRound,
      },
    ],
  },
};

export function LandingMegaNav({ signedIn }: { signedIn: boolean }) {
  const [openMenu, setOpenMenu] = React.useState<MegaKey | null>(null);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = React.useRef<HTMLDivElement>(null);

  const cancelClose = React.useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = React.useCallback(() => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 150);
  }, [cancelClose]);

  const handleOpen = React.useCallback(
    (key: MegaKey) => {
      cancelClose();
      setOpenMenu(key);
    },
    [cancelClose],
  );

  React.useEffect(() => {
    return () => cancelClose();
  }, [cancelClose]);

  React.useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const activeData = openMenu ? MEGA_DATA[openMenu] : null;

  return (
    <div className="sticky top-3 z-40 mx-auto w-full max-w-[1160px] px-4 sm:px-10">
      <div
        ref={navRef}
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
        className="relative"
      >
        {/* Frosted-Glass Floating Pill Navbar */}
        <div className="flex h-14 items-center justify-between rounded-[18px] border border-white/70 bg-white/75 px-4 shadow-[0_14px_40px_-18px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl backdrop-saturate-150 transition-all duration-200 sm:px-5">
          <Link
            href="/"
            onClick={() => setOpenMenu(null)}
            className="group inline-flex items-center gap-2.5"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#151515] transition-transform duration-200 group-hover:scale-105">
              <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path d="M6 22C11 22 11.5 10 17.5 10H24" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M21 7L25 10L21 13" stroke="#01d7e4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
              </svg>
            </span>
            <span className="font-sora text-[15px] font-medium tracking-[-0.02em] text-[#151515]">
              Reroute
            </span>
          </Link>

          {/* Center Hover-Intent Nav Triggers */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1 text-[13px] font-medium">
            {(['scenarios', 'tools', 'workflows'] as const).map((key) => {
              const isOpen = openMenu === key;
              const label =
                key === 'scenarios' ? 'Scenarios' : key === 'tools' ? 'MCP Tools' : 'Workflows';
              return (
                <button
                  key={key}
                  type="button"
                  aria-expanded={isOpen}
                  onMouseEnter={() => handleOpen(key)}
                  onFocus={() => handleOpen(key)}
                  onClick={() => setOpenMenu(isOpen ? null : key)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 transition-all duration-200 ${
                    isOpen
                      ? 'bg-[#151515]/6 text-[#151515] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
                      : 'text-[#5a5854] hover:bg-[#151515]/5 hover:text-[#151515]'
                  }`}
                >
                  <span>{label}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#151515]' : 'opacity-65'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
            <a
              href="#scenarios"
              onMouseEnter={() => setOpenMenu(null)}
              onClick={() => setOpenMenu(null)}
              className="inline-flex h-8 items-center rounded-full px-3.5 text-[#5a5854] transition-all duration-200 hover:bg-[#151515]/5 hover:text-[#151515]"
            >
              Pricing
            </a>
            <Link
              href="/evals"
              onMouseEnter={() => setOpenMenu(null)}
              onClick={() => setOpenMenu(null)}
              className="inline-flex h-8 items-center rounded-full px-3.5 text-[#5a5854] transition-all duration-200 hover:bg-[#151515]/5 hover:text-[#151515]"
            >
              Evals
            </Link>
          </nav>

          {/* Right CTA */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[#5a5854] transition-colors duration-200 hover:bg-[#151515]/5 hover:text-[#151515]"
            >
              {signedIn ? 'Account' : 'Sign in'}
            </Link>
            <Button
              asChild
              size="sm"
              className="h-9 rounded-full bg-[#151515] px-4 text-[13px] font-medium text-white shadow-xs transition-transform duration-200 hover:scale-[1.02] hover:bg-black active:scale-[0.98]"
            >
              <Link href={signedIn ? '/dashboard' : '/console'}>
                {signedIn ? 'Open Workspace' : 'Open Console'}
              </Link>
            </Button>
          </div>

          {/* Mobile Menu */}
          <div className="md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" aria-label="Open menu" className="size-8 rounded-full border-[#e5e2dc] bg-white/90">
                  <Menu className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild><a href="#scenarios">Scenarios</a></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/console">Recovery Console</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/evals">Recorded Evals</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link href="/login">Sign in</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/console" className="font-semibold">Open Console</Link></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Frosted-Glass Compact Popover with Smooth Drop & Blur Reveal */}
        <div
          aria-hidden={!activeData}
          onMouseEnter={cancelClose}
          className={`hidden md:block absolute left-1/2 top-[calc(100%+10px)] w-[580px] -translate-x-1/2 origin-top overflow-hidden rounded-[20px] border border-white/75 bg-white/82 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            activeData
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100 blur-0'
              : 'pointer-events-none -translate-y-2.5 scale-[0.97] opacity-0 blur-[4px]'
          }`}
        >
          {activeData && (
            <>
              <div className="grid grid-cols-2 gap-1.5 p-3">
                {activeData.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.title}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="group flex items-start gap-3 rounded-[12px] p-2.5 transition-all duration-150 hover:bg-white/90 hover:shadow-[0_2px_10px_-4px_rgba(0,0,0,0.08)]"
                    >
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px] border border-[#ece9e2] bg-[#faf8f5]/90 text-[#151515] transition-all duration-150 group-hover:scale-105 group-hover:border-[#b7eef2] group-hover:bg-[#eeffff] group-hover:text-[#006772]">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-semibold text-[#151515]">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="rounded-md bg-[#151515]/5 px-1.5 py-0.5 text-[10px] font-semibold text-[#5a5854]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[#646567]">
                          {item.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-[#e5e2dc]/60 bg-[#faf8f5]/75 px-4 py-2.5 text-[11px] backdrop-blur-md">
                <span className="text-[#646567]">{activeData.summary}</span>
                <Link
                  href={activeData.ctaHref}
                  onClick={() => setOpenMenu(null)}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#151515] transition-transform duration-150 hover:translate-x-0.5"
                >
                  {activeData.ctaLabel}
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
