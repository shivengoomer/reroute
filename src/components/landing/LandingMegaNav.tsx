"use client";

import Link from "next/link";
import { ArrowUpRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#human-control", label: "Your control" },
  { href: "#questions", label: "FAQs" },
];

export function LandingMegaNav() {
  return (
    <header className="mx-auto w-full max-w-[1160px] px-4 sm:px-8">
      <div className="flex h-16 items-center justify-between rounded-[20px] border border-white/80 bg-[#fffefa]/90 px-5 shadow-[0_8px_32px_-20px_#30271940] backdrop-blur-lg">
        <Link
          href="/"
          aria-label="Reroute home"
          className="flex items-center gap-2.5 rounded-lg text-[17px] font-semibold tracking-[-.04em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
        >
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#25231f]">
            <svg
              width="20"
              height="20"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 22C11 22 11.5 10 17.5 10H24"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M21 7L25 10L21 13"
                stroke="#78d7d5"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="7" cy="22" r="2.4" fill="#e4b55e" />
            </svg>
          </span>
          Reroute
          <span
            className="ml-0.5 size-1.5 rounded-full bg-[#d5a65a]"
            aria-hidden="true"
          />
        </Link>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 text-[13px] text-[#6f6a62] md:flex"
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-md py-2 transition-colors hover:text-[#25231f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-5 md:flex">
          <Link
            href="#workspace"
            className="clay-pill-dark flex h-10 items-center gap-2 px-5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
          >
            Open workspace
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label="Open navigation"
              variant="outline"
              size="icon"
              className="size-10 rounded-full md:hidden"
            >
              <Menu size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {links.map((link) => (
              <DropdownMenuItem key={link.href} asChild>
                <a href={link.href}>{link.label}</a>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="#workspace">Open workspace</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
