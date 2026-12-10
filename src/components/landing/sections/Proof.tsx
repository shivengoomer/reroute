"use client";

import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import {
  LANDING_POSITIONING,
  PROOF_CONTENT,
} from "@/components/landing/content";

export const PROOF_STOP = PROOF_CONTENT.stop;

export function ProofSection({
  progress,
  signedIn,
}: {
  progress: number;
  signedIn: boolean;
}) {
  const rowLit = progress >= 0.85;
  const delivered = progress >= 0.94;

  return (
    <section
      id={PROOF_STOP.id}
      className="relative border-t border-black/[0.06] py-20 sm:py-24"
    >
      <div className="relative z-20 mx-auto max-w-[1120px] space-y-14 px-5 pl-[88px] md:pl-8 sm:px-8">
        {/* Proof Table + Munich Arrival Door */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)] lg:col-span-8">
            <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
              <p className="font-mono text-[13px] font-medium text-[#111111]">
                SHP-2048 · Proof table
              </p>
              <span className="rounded-full border border-black/[0.08] px-3 py-1 font-mono text-[12px] text-[#111111]">
                {PROOF_CONTENT.capBadge}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[12px] font-medium text-[#555555]">
                    <th className="px-6 py-3.5">Option</th>
                    <th className="px-4 py-3.5">ETA</th>
                    <th className="px-4 py-3.5">Formula</th>
                    <th className="px-6 py-3.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {PROOF_CONTENT.rows.map((row) => (
                    <tr
                      key={row.route}
                      className="transition-colors duration-300"
                      style={
                        row.chosen && rowLit
                          ? { backgroundColor: "rgba(58, 166, 185, 0.12)" }
                          : undefined
                      }
                    >
                      <td className="px-6 py-3.5 font-medium text-[#111111]">
                        {row.route}
                        {row.chosen && (
                          <span className="ml-2 rounded-full bg-[#3AA6B9]/16 px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#185A66]">
                            Chosen
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#555555]">
                        {row.eta}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#555555]">
                        {row.breakdown}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#111111]">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-black/[0.06] px-6 py-3 text-[12px] text-[#555555]">
              {PROOF_CONTENT.footnote}
            </div>
          </div>

          {/* Flattened Munich Warehouse Arrival Card */}
          <div className="flex flex-col justify-between overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)] lg:col-span-4">
            <div className="px-6 py-4">
              <p className="font-mono text-[12px] text-[#555555]">
                MUNICH TERMINAL · BAY 04
              </p>
              <p className="mt-1 text-[18px] font-semibold text-[#111111]">
                Warehouse dock
              </p>
            </div>

            {/* Architectural Warehouse Loading Bay SVG */}
            <div className="border-y border-black/[0.06] bg-[#F7F5F2] px-4 pt-4 pb-2">
              <svg
                viewBox="0 0 240 104"
                className="h-24 w-full"
                aria-hidden="true"
              >
                <line x1="0" y1="92" x2="240" y2="92" stroke="rgba(17,17,17,0.14)" strokeWidth="1.5" />
                <rect x="34" y="14" width="172" height="78" rx="4" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
                <rect x="92" y="21" width="56" height="12" rx="6" fill="#111111" />
                <text
                  x="120"
                  y="29.5"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="7"
                  fontFamily="monospace"
                >
                  BAY 04
                </text>
                <rect
                  x="62"
                  y="38"
                  width="116"
                  height="54"
                  rx="2"
                  fill={delivered ? "rgba(58, 166, 185, 0.14)" : "#EBE8E1"}
                  stroke="rgba(17,17,17,0.22)"
                  strokeWidth="1.2"
                />
                <g
                  style={{
                    transform: delivered ? "translateY(-36px)" : "translateY(0px)",
                    transition: "transform 500ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                  }}
                >
                  <rect x="64" y="40" width="112" height="44" fill="#DCD7CE" />
                  <line x1="64" y1="50" x2="176" y2="50" stroke="rgba(17,17,17,0.12)" />
                  <line x1="64" y1="60" x2="176" y2="60" stroke="rgba(17,17,17,0.12)" />
                  <line x1="64" y1="70" x2="176" y2="70" stroke="rgba(17,17,17,0.12)" />
                  <line x1="64" y1="80" x2="176" y2="80" stroke="rgba(17,17,17,0.12)" />
                </g>
                <rect x="54" y="76" width="6" height="16" rx="1" fill="#111111" />
                <rect x="180" y="76" width="6" height="16" rx="1" fill="#111111" />
              </svg>
            </div>

            <div className="flex items-center gap-2 px-6 py-4 font-mono text-[13px] font-medium text-[#111111]">
              <span
                className={`inline-flex size-5 items-center justify-center rounded-full ${
                  delivered
                    ? "bg-[#3AA6B9] text-white"
                    : "bg-[#F0EDE8] text-[#555555]"
                }`}
              >
                <Check className="size-3" aria-hidden="true" />
              </span>
              <span>Delivered - Day 4</span>
            </div>
          </div>
        </div>

        {/* Dedicated open road bay for Munich arrival */}
        <div className="grid grid-cols-12 items-end">
          <div className="col-span-12 md:col-span-5" />
          <div
            data-road-anchor="proof"
            className="col-span-12 flex h-36 items-end justify-center md:col-span-7"
          >
            <span className="mb-2 rounded-full border border-[#3AA6B9]/30 bg-white/95 px-3 py-1 font-mono text-[12px] font-medium text-[#185A66] backdrop-blur-sm">
              Munich Terminal · Bay 04 · Arrived Day 4
            </span>
          </div>
        </div>

        {/* 6/6 Evals Strip */}
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111111]">
              6/6 evals passing
            </h2>
            <Link
              href="/evals"
              className="font-mono text-[13px] font-medium text-[#111111] hover:underline"
            >
              View evals -&gt;
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROOF_CONTENT.evals.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-[20px] border border-black/[0.08] bg-white px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
              >
                <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#111111]">
                  <Check className="size-4 text-[#185A66]" aria-hidden="true" />
                  {ev.label}
                </span>
                <span className="font-mono text-[12px] text-[#555555]">
                  {ev.result}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Final CTA */}
        <div className="border-t border-black/[0.06] pt-14 text-center">
          <p className="mx-auto max-w-[740px] text-[clamp(26px,3.8vw,44px)] font-semibold leading-[1.1] tracking-[-0.03em] text-[#111111]">
            {LANDING_POSITIONING}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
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
      </div>
    </section>
  );
}
