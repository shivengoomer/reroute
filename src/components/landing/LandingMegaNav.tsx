'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import { RerouteMark } from '@/components/RerouteMark';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

const links = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#human-control', label: 'Your control' },
  { href: '#questions', label: 'FAQs' },
];

export function LandingMegaNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const sectionToFocus = useRef<string | null>(null);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <header className="mx-auto w-full max-w-[1160px] px-4 sm:px-8">
      <div className="flex h-16 items-center justify-between rounded-[20px] border border-white/80 bg-[#fffefa]/90 px-5 shadow-[0_8px_32px_-20px_#30271940] backdrop-blur-lg">
        <Link href="/" aria-label="Reroute home" className="flex items-center gap-2.5 rounded-lg text-[17px] font-semibold tracking-[-.04em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]">
          <RerouteMark />
          Reroute<span className="ml-0.5 size-1.5 rounded-full bg-[#d5a65a]" aria-hidden="true" />
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-[13px] text-[#6f6a62] md:flex">
          {links.map(link => <a key={link.href} href={link.href} className="rounded-md py-2 transition-colors hover:text-[#25231f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]">{link.label}</a>)}
        </nav>
        <div className="hidden items-center gap-5 md:flex">
          <Link href={signedIn ? '/settings' : '/login'} className="rounded-lg text-[13px] text-[#625c54] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]">{signedIn ? 'Account' : 'Sign in'}</Link>
          <Link href={signedIn ? '/dashboard' : '/signup'} className="clay-pill-dark flex h-10 items-center gap-2 px-5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]">{signedIn ? 'Open workspace' : 'Get started'}<ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              type="button"
              aria-label="Open navigation"
              variant="outline"
              size="icon"
              className="size-11 rounded-full border-[#e5e0d7] bg-transparent text-[#25231f] hover:bg-[#f1ede5] focus-visible:ring-[#006772] md:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="right"
            showCloseButton={false}
            onCloseAutoFocus={(event) => {
              const sectionId = sectionToFocus.current;
              sectionToFocus.current = null;
              if (!sectionId) return;

              const section = document.getElementById(sectionId);
              if (section) {
                event.preventDefault();
                section.focus({ preventScroll: true });
              }
            }}
            className="h-dvh w-[min(100vw,25rem)] max-w-none gap-0 overflow-y-auto overscroll-contain border-[#e5e0d7] bg-[#faf8f4] px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#25231f] data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right motion-reduce:animate-none"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#e5e0d7] pb-4">
              <SheetTitle className="flex items-center gap-2 text-xl font-semibold tracking-[-.04em] text-[#25231f]">
                <RerouteMark />
                Reroute
                <span className="size-1.5 rounded-full bg-[#d5a65a]" aria-hidden="true" />
              </SheetTitle>
              <SheetDescription className="sr-only">
                Landing page sections and workspace access.
              </SheetDescription>
              <SheetClose asChild>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e5e0d7] bg-[#fffefa] px-3.5 text-sm font-medium hover:bg-[#f1ede5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006772]"
                >
                  <X className="size-4" aria-hidden="true" />
                  Close
                </button>
              </SheetClose>
            </div>

            <nav aria-label="Landing page navigation" className="mt-5">
              {links.map((link) => (
                <SheetClose key={link.href} asChild>
                  <a
                    href={link.href}
                    onClick={() => { sectionToFocus.current = link.href.slice(1); }}
                    className="group flex min-h-16 items-center justify-between gap-4 border-b border-[#e5e0d7] px-1 text-[clamp(1.4rem,6vw,1.75rem)] font-medium leading-tight tracking-[-.035em] hover:text-[#006772] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#006772]"
                  >
                    {link.label}
                    <ArrowRight className="size-4 shrink-0 text-[#62796e] transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                  </a>
                </SheetClose>
              ))}
            </nav>

            <div className="mt-auto space-y-2 pt-9">
              <SheetClose asChild>
                <Link
                  href={signedIn ? '/dashboard' : '/login'}
                  className="flex min-h-12 items-center justify-between gap-4 rounded-full bg-[#25231f] px-5 text-sm font-semibold text-[#fffefa] hover:bg-[#36312a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006772]"
                >
                  {signedIn ? 'Open workspace' : 'Sign in'}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </SheetClose>
              <SheetClose asChild>
                <Link
                  href={signedIn ? '/settings' : '/signup'}
                  className="flex min-h-11 items-center justify-center rounded-full border border-[#e5e0d7] px-4 text-sm font-medium text-[#006772] hover:bg-[#edf7f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006772]"
                >
                  {signedIn ? 'Account settings' : 'Create workspace'}
                </Link>
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
