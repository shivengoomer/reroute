"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type PileKind = "box" | "ring" | "node";

interface PileItem {
  id: string;
  kind: PileKind;
  left: string;
  bottom: number;
  widthPct: number;
  maxPx: number;
  rotate: number;
  bg: string;
  accent: string;
  hideOnMobile?: boolean;
}

const PILE_ITEMS: readonly PileItem[] = [
  {
    id: "p1",
    kind: "box",
    left: "1%",
    bottom: -14,
    widthPct: 16,
    maxPx: 124,
    rotate: -11,
    bg: "#c3a068",
    accent: "#e8ddc9",
  },
  {
    id: "p2",
    kind: "ring",
    left: "9%",
    bottom: 26,
    widthPct: 12,
    maxPx: 92,
    rotate: 14,
    bg: "#819d91",
    accent: "#e8ddc9",
    hideOnMobile: true,
  },
  {
    id: "p3",
    kind: "node",
    left: "16%",
    bottom: -10,
    widthPct: 14,
    maxPx: 104,
    rotate: -6,
    bg: "#bf8d79",
    accent: "#28251f",
  },
  {
    id: "p4",
    kind: "box",
    left: "24%",
    bottom: 18,
    widthPct: 13,
    maxPx: 108,
    rotate: 9,
    bg: "#f2eadc",
    accent: "#819d91",
    hideOnMobile: true,
  },
  {
    id: "p5",
    kind: "ring",
    left: "32%",
    bottom: -16,
    widthPct: 14,
    maxPx: 110,
    rotate: -15,
    bg: "#c3a068",
    accent: "#f2eadc",
  },
  {
    id: "p6",
    kind: "box",
    left: "41%",
    bottom: 12,
    widthPct: 15,
    maxPx: 118,
    rotate: 7,
    bg: "#819d91",
    accent: "#e8ddc9",
  },
  {
    id: "p7",
    kind: "node",
    left: "50%",
    bottom: -12,
    widthPct: 12,
    maxPx: 96,
    rotate: 18,
    bg: "#f2eadc",
    accent: "#bf8d79",
    hideOnMobile: true,
  },
  {
    id: "p8",
    kind: "box",
    left: "58%",
    bottom: 22,
    widthPct: 14,
    maxPx: 112,
    rotate: -9,
    bg: "#bf8d79",
    accent: "#e8ddc9",
  },
  {
    id: "p9",
    kind: "ring",
    left: "67%",
    bottom: -14,
    widthPct: 13,
    maxPx: 100,
    rotate: 12,
    bg: "#819d91",
    accent: "#c3a068",
  },
  {
    id: "p10",
    kind: "box",
    left: "75%",
    bottom: 16,
    widthPct: 15,
    maxPx: 120,
    rotate: -14,
    bg: "#c3a068",
    accent: "#f2eadc",
    hideOnMobile: true,
  },
  {
    id: "p11",
    kind: "node",
    left: "83%",
    bottom: -8,
    widthPct: 13,
    maxPx: 98,
    rotate: 8,
    bg: "#f2eadc",
    accent: "#819d91",
  },
  {
    id: "p12",
    kind: "ring",
    left: "90%",
    bottom: 20,
    widthPct: 14,
    maxPx: 104,
    rotate: -16,
    bg: "#bf8d79",
    accent: "#e8ddc9",
  },
];

const NAV_LINKS = [
  { label: "How it works", href: "#how-it-works", internal: false },
  { label: "Features", href: "#features", internal: false },
  { label: "FAQ", href: "#questions", internal: false },
  { label: "Sign in", href: "/login", internal: true },
] as const;

function PilePiece({ item }: { item: PileItem }) {
  const hoverLift =
    "pointer-events-auto transition-transform duration-200 ease-out hover:-translate-y-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

  return (
    <div
      className={`absolute ${item.hideOnMobile ? "hidden sm:block" : "block"}`}
      style={{
        left: item.left,
        bottom: `${item.bottom}px`,
        width: `clamp(52px, ${item.widthPct}%, ${item.maxPx}px)`,
        aspectRatio: "1 / 1",
        transform: `rotate(${item.rotate}deg)`,
      }}
    >
      {item.kind === "box" && (
        <div
          className={`relative h-full w-full overflow-hidden rounded-[12px] border-[1.5px] border-[#28251f] ${hoverLift}`}
          style={{ backgroundColor: item.bg }}
        >
          <div
            className="mx-auto h-[26%] w-[36%] border-x-[1.5px] border-b-[1.5px] border-[#28251f]"
            style={{ backgroundColor: item.accent }}
          />
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-1">
            <span className="h-[2px] w-4 rounded-full bg-[#28251f]" />
            <span className="h-[2px] w-2 rounded-full bg-[#28251f]/60" />
          </div>
        </div>
      )}
      {item.kind === "ring" && (
        <div
          className={`flex h-full w-full items-center justify-center rounded-full border-[1.5px] border-[#28251f] ${hoverLift}`}
          style={{ backgroundColor: item.bg }}
        >
          <div
            className="flex h-[52%] w-[52%] items-center justify-center rounded-full border-[1.5px] border-[#28251f]"
            style={{ backgroundColor: item.accent }}
          >
            <span className="h-2 w-2 rounded-full bg-[#28251f]" />
          </div>
        </div>
      )}
      {item.kind === "node" && (
        <div
          className={`flex h-full w-full items-center justify-center rounded-full border-[1.5px] border-[#28251f] ${hoverLift}`}
          style={{ backgroundColor: item.bg }}
        >
          <svg viewBox="0 0 40 40" className="h-[58%] w-[58%]" fill="none">
            <path
              d="M9 28 C14 14, 24 26, 31 12"
              stroke="#28251f"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle
              cx="9"
              cy="28"
              r="3.5"
              fill={item.accent}
              stroke="#28251f"
              strokeWidth="2"
            />
            <circle
              cx="31"
              cy="12"
              r="3.5"
              fill={item.accent}
              stroke="#28251f"
              strokeWidth="2"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

export function LandingFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="w-full px-4 pb-8 pt-4 sm:px-6">
      <div className="relative mx-auto max-w-[1224px] overflow-hidden rounded-[28px] bg-[#e8ddc9] px-5 pb-44 pt-10 text-[#28251f] sm:px-10 sm:pt-12 md:min-h-[560px] md:px-16 md:pb-48 md:pt-16">
        <div className="mx-auto max-w-[1096px]">
          <div
            aria-label="Reroute"
            className="flex select-none items-baseline text-[clamp(80px,20vw,230px)] font-black leading-[0.86] tracking-[-.08em] text-[#28251f]"
          >
            <span aria-hidden="true">rer</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              fill="none"
              className="mx-[0.015em] inline-block h-[0.68em] w-[0.68em] shrink-0 translate-y-[0.04em]"
            >
              <circle
                cx="50"
                cy="50"
                r="37"
                stroke="#28251f"
                strokeWidth="18"
              />
              <path
                d="M74 22 A37 37 0 1 0 85 60"
                stroke="#819d91"
                strokeWidth="15"
                strokeLinecap="round"
              />
              <path
                d="M67 13 L82 23 L68 33"
                stroke="#819d91"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx="85"
                cy="60"
                r="5"
                fill="#e8ddc9"
                stroke="#28251f"
                strokeWidth="3"
              />
            </svg>
            <span aria-hidden="true">ute</span>
          </div>

          <p className="mt-4 text-lg font-medium tracking-tight text-[#28251f]/85 sm:text-xl">
            Clear decisions. Calmer deliveries.
          </p>

          <div className="mt-10 flex flex-col gap-6 sm:mt-12 md:flex-row md:items-end md:justify-between">
            <Link
              href={signedIn ? "/intake" : "/signup"}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[#28251f] px-5 py-3 text-sm font-semibold text-[#e8ddc9] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28251f] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span>Start your next recovery</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium"
            >
              {NAV_LINKS.map((item) =>
                item.internal ? (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28251f]"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={item.href}
                    href={item.href}
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28251f]"
                  >
                    {item.label}
                  </a>
                ),
              )}
              <a
                href="https://github.com/shivengoomer/reroute"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Reroute on GitHub"
                className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28251f]"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                <span>GitHub</span>
              </a>
            </nav>
          </div>

          <p className="mt-6 text-xs text-[#28251f]/75">
            © 2026 Reroute. Current bookings are simulated.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[150px] overflow-hidden"
        >
          {PILE_ITEMS.map((item) => (
            <PilePiece key={item.id} item={item} />
          ))}
        </div>
      </div>
    </footer>
  );
}
