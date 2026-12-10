"use client";

import * as React from "react";
import Link from "next/link";
import { LandingMegaNav } from "@/components/landing/LandingMegaNav";
import { RoadPath } from "@/components/landing/RoadPath";
import { TruckLayer } from "@/components/landing/TruckLayer";
import { ROUTE_STOPS } from "@/components/landing/content";
import { DelaySection } from "@/components/landing/sections/Delay";
import { InvestigationSection } from "@/components/landing/sections/Investigation";
import { DecisionSection } from "@/components/landing/sections/Decision";
import { GateSection } from "@/components/landing/sections/Gate";
import { ProofSection } from "@/components/landing/sections/Proof";
import {
  useRouteProgress,
  type PathSample,
} from "@/lib/useRouteProgress";

export function LandingPage({ signedIn = false }: { signedIn?: boolean }) {
  const worldContainerRef = React.useRef<HTMLDivElement>(null);
  const samplesRef = React.useRef<PathSample[]>([]);
  const [gateApproved, setGateApproved] = React.useState(false);
  const [samplesVersion, setSamplesVersion] = React.useState(0);

  const handleSamplesReady = React.useCallback(() => {
    setSamplesVersion((v) => v + 1);
  }, []);

  const routeState = useRouteProgress(samplesRef, gateApproved, samplesVersion);

  function jumpToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({
      behavior: routeState.reducedMotion ? "instant" : "smooth",
      block: "start",
    });
  }

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#111111] flex flex-col pb-20">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#111111] focus:px-4 focus:py-2 text-sm font-medium text-white"
      >
        Skip to main content
      </a>

      {/* Floating Pill Nav (above truck z-30) */}
      <div className="sticky top-0 z-40 pt-3">
        <LandingMegaNav signedIn={signedIn} />
      </div>

      {/* Fixed Persistent Truck Layer (above backgrounds, below nav & modals) */}
      <TruckLayer state={routeState} />

      <main
        id="landing-main"
        ref={worldContainerRef}
        tabIndex={-1}
        className="relative flex-1 overflow-x-clip focus:outline-none"
      >
        {/* Continuous SVG Road S-curving through the entire document */}
        <RoadPath
          containerRef={worldContainerRef}
          progress={routeState.progress}
          samplesRef={samplesRef}
          onSamplesReady={handleSamplesReady}
        />

        <DelaySection progress={routeState.progress} signedIn={signedIn} />
        <InvestigationSection progress={routeState.progress} />
        <DecisionSection progress={routeState.progress} />
        <GateSection
          approved={gateApproved}
          onApprove={() => setGateApproved(true)}
        />
        <ProofSection progress={routeState.progress} signedIn={signedIn} />
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-20 border-t border-black/[0.06] py-8">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-5 text-[13px] text-[#555555] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-medium text-[#111111]">REROUTE</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-6">
            <Link href="/console" className="hover:text-[#111111]">
              Console
            </Link>
            <Link href="/evals" className="hover:text-[#111111]">
              Evals
            </Link>
            <Link href="/dashboard" className="hover:text-[#111111]">
              Dashboard
            </Link>
            <Link href="/login" className="hover:text-[#111111]">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>

      {/* Fixed Bottom Chapter Rail (01-04 + Arrival) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-white/90 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="h-[2px] bg-[#111111] transition-[width] duration-75"
          style={{ width: `${(routeState.progress * 100).toFixed(1)}%` }}
        />
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-2 px-4 py-2.5 sm:px-8">
          <div
            role="tablist"
            aria-label="Story chapters"
            className="flex items-center gap-1.5 overflow-x-auto"
          >
            {ROUTE_STOPS.slice(0, 4).map((stop, idx) => {
              const isActive = routeState.activeStopIndex === idx;
              return (
                <button
                  key={stop.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => jumpToSection(stop.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#111111] text-white"
                      : "text-[#555555] hover:bg-black/[0.04] hover:text-[#111111]"
                  }`}
                >
                  <span className="font-mono opacity-80">{stop.num}</span>
                  <span className="hidden sm:inline">{stop.label}</span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[12px] text-[#555555]">
            {gateApproved
              ? `${Math.round(routeState.progress * 100)}%`
              : routeState.rawProgress > 0.72
                ? "Gate locked"
                : `${Math.round(routeState.progress * 100)}%`}
          </span>
        </div>
      </div>
    </div>
  );
}
