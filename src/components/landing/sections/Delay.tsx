"use client";

import * as React from "react";
import Link from "next/link";
import { DELAY_CONTENT } from "@/components/landing/content";

export const DELAY_STOP = DELAY_CONTENT.stop;

export function DelaySection({
  progress,
  signedIn,
}: {
  progress: number;
  signedIn: boolean;
}) {
  const dayStep = Math.min(
    4,
    Math.max(0, Math.floor((progress / DELAY_STOP.end) * 4.5)),
  );
  const currentExposure = dayStep * 1500;
  const barrierShake =
    progress > 0.02 && progress < 0.2 ? Math.sin(progress * 180) * 2.2 : 0;

  return (
    <section
      id={DELAY_STOP.id}
      className="relative pt-16 pb-12 sm:pt-24 sm:pb-16"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 72% 18%, rgba(229, 169, 60, 0.09), transparent 55%)",
      }}
    >
      <div className="relative z-20 mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-12 px-5 pl-[88px] md:grid-cols-12 md:pl-8 sm:px-8">
        {/* Copy column (left, max 520px) */}
        <div className="max-w-[520px] space-y-6 md:col-span-6">
          <h1 className="text-[clamp(36px,5.2vw,64px)] font-semibold leading-[1.04] tracking-[-0.03em] text-[#111111]">
            {DELAY_CONTENT.headline}
          </h1>

          <p className="text-[18px] leading-[1.6] text-[#555555]">
            {DELAY_CONTENT.sub}
          </p>

          <div className="flex flex-wrap gap-2">
            {DELAY_CONTENT.chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-black/[0.08] bg-white px-3.5 py-1 font-mono text-[12px] text-[#111111]"
              >
                {chip}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={signedIn ? "/dashboard" : "/console?scenario=express"}
              className="inline-flex h-11 items-center rounded-full bg-[#111111] px-6 text-[14px] font-medium text-white transition-colors hover:bg-black"
            >
              {signedIn ? "Open workspace ->" : "Run Scenario 1 ->"}
            </Link>
            <Link
              href="/evals"
              className="inline-flex h-11 items-center rounded-full border border-black/[0.08] bg-white px-6 text-[14px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
            >
              View 6/6 Evals
            </Link>
          </div>
        </div>

        {/* Visual column (right): Flattened Rotterdam Quay terminal card */}
        <div className="md:col-span-6">
          <div className="overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex items-center justify-between px-6 py-4">
              <div>
                <p className="font-mono text-[12px] text-[#555555]">
                  ROTTERDAM QUAY · SHP-2048
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[#111111]">
                  Port congestion barrier
                </p>
              </div>
              <span className="rounded-full bg-[#E5484D]/12 px-3 py-1 font-mono text-[12px] font-medium text-[#9F1D22]">
                ${currentExposure.toLocaleString("en-US")} exposure
              </span>
            </div>

            {/* Architectural Gantry Crane + Container Yard + Mechanical Red Barrier */}
            <div className="border-y border-black/[0.06] bg-[#F7F5F2] px-5 pt-4 pb-3">
              <svg
                viewBox="0 0 420 112"
                className="h-28 w-full"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="98"
                  x2="420"
                  y2="98"
                  stroke="rgba(17,17,17,0.14)"
                  strokeWidth="1.5"
                />
                <g
                  stroke="rgba(17,17,17,0.24)"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M36 98 V20 M72 98 V20 M36 20 H195 M36 42 L72 20 M72 42 L36 20 M135 20 V44" />
                  <rect x="122" y="44" width="26" height="10" rx="2" fill="rgba(17,17,17,0.08)" />
                </g>
                <rect x="30" y="76" width="44" height="22" rx="2" fill="#E6E2DA" stroke="rgba(17,17,17,0.16)" />
                <rect x="78" y="76" width="44" height="22" rx="2" fill="#DCD7CE" stroke="rgba(17,17,17,0.16)" />
                <rect x="54" y="54" width="44" height="22" rx="2" fill="#EAE6DF" stroke="rgba(17,17,17,0.16)" />
                <rect x="364" y="56" width="24" height="42" rx="3" fill="#111111" />
                <rect x="369" y="62" width="14" height="10" rx="1.5" fill="#F7F5F2" opacity="0.9" />
                <g
                  style={{
                    transform: `rotate(${barrierShake.toFixed(2)}deg)`,
                    transformOrigin: "366px 76px",
                  }}
                >
                  <rect x="236" y="72" width="130" height="7" rx="3.5" fill="#E5484D" />
                  <rect x="258" y="72" width="14" height="7" fill="#FFFFFF" opacity="0.9" />
                  <rect x="294" y="72" width="14" height="7" fill="#FFFFFF" opacity="0.9" />
                  <rect x="330" y="72" width="14" height="7" fill="#FFFFFF" opacity="0.9" />
                  <circle cx="366" cy="75.5" r="5" fill="#111111" stroke="#FFFFFF" strokeWidth="1.5" />
                </g>
              </svg>
            </div>

            {/* Flat segmented Day 5 -> Day 9 penalty strip */}
            <div className="grid grid-cols-5 divide-x divide-black/[0.06]">
              {DELAY_CONTENT.days.map((d, idx) => {
                const active = idx <= dayStep;
                return (
                  <div
                    key={d.day}
                    className={`px-2 py-3 text-center transition-colors ${
                      active ? "bg-[#E5484D]/[0.07]" : "bg-white"
                    }`}
                  >
                    <p className="font-mono text-[12px] text-[#555555]">
                      {d.day}
                    </p>
                    <p className="mt-0.5 font-mono text-[12px] font-semibold text-[#111111]">
                      {d.delta}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated open road bay for the parked truck at Rotterdam Quay */}
      <div className="mx-auto mt-10 max-w-[1120px] px-5 pl-[88px] md:pl-8 sm:px-8">
        <div className="grid grid-cols-12 items-end">
          <div className="col-span-12 md:col-span-5" />
          <div
            data-road-anchor="delay"
            className="col-span-12 flex h-36 items-end justify-center md:col-span-7"
          >
            <span className="mb-2 rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 font-mono text-[12px] text-[#555555] backdrop-blur-sm">
              Rotterdam Quay · Held at Day 5 SLA
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
