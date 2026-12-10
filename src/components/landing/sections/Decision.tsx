"use client";

import * as React from "react";
import { DECISION_CONTENT } from "@/components/landing/content";

export const DECISION_STOP = DECISION_CONTENT.stop;

export function DecisionSection({ progress }: { progress: number }) {
  const decided = progress >= 0.56;

  return (
    <section
      id={DECISION_STOP.id}
      className="relative border-t border-black/[0.06] py-20 sm:py-24"
    >
      <div className="relative z-20 mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-12 px-5 pl-[88px] md:grid-cols-12 md:pl-8 sm:px-8">
        {/* Copy column (left) */}
        <div className="max-w-[520px] space-y-5 md:col-span-5">
          <h2 className="text-[clamp(28px,4vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#111111]">
            {DECISION_CONTENT.headline}
          </h2>
          <p className="text-[18px] leading-[1.6] text-[#555555]">
            {DECISION_CONTENT.sub}
          </p>
        </div>

        {/* Visual column (right): Flattened 4-lane comparison card */}
        <div className="md:col-span-7">
          <div className="overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-6 py-4">
              <span className="rounded-full bg-[#3AA6B9]/14 px-3 py-1 font-mono text-[12px] font-medium text-[#185A66]">
                {DECISION_CONTENT.savingsLabel}
              </span>
              <span className="rounded-full border border-black/[0.08] px-3 py-1 font-mono text-[12px] text-[#555555]">
                {DECISION_CONTENT.capLabel}
              </span>
            </div>

            <div className="relative divide-y divide-black/[0.06]">
              {/* $4,500 cap line at 75% of $6,000 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed border-[#111111]/35"
                style={{ left: "75%" }}
              />

              {DECISION_CONTENT.lanes.map((lane) => {
                const widthPct = (lane.price / 6000) * 100;
                const faded = decided && !lane.winner;
                return (
                  <div
                    key={lane.id}
                    className={`px-6 py-4 transition-opacity duration-400 ${
                      lane.winner ? "bg-[#3AA6B9]/[0.07]" : "bg-white"
                    }`}
                    style={{ opacity: faded ? 0.32 : 1 }}
                  >
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[#111111]">
                        {lane.name}{" "}
                        <span className="ml-1.5 font-mono text-[12px] text-[#555555]">
                          {lane.eta}
                        </span>
                      </span>
                      <div className="flex items-center gap-2.5">
                        {!lane.winner && lane.overDelta && (
                          <span className="font-mono text-[12px] text-[#555555]">
                            {lane.overDelta}
                          </span>
                        )}
                        <span className="font-mono text-[14px] font-semibold text-[#111111]">
                          ${lane.price.toLocaleString("en-US")}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/[0.06]">
                      <div
                        className="h-full rounded-full transition-[width] duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: lane.winner ? "#3AA6B9" : "#C9C5BD",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated open road bay for 4-lane fork */}
      <div className="mx-auto mt-10 max-w-[1120px] px-5 pl-[88px] md:pl-8 sm:px-8">
        <div className="grid grid-cols-12 items-end">
          <div className="col-span-12 md:col-span-5" />
          <div
            data-road-anchor="decision"
            className="col-span-12 flex h-36 items-end justify-center md:col-span-7"
          >
            <span className="mb-2 rounded-full border border-[#3AA6B9]/30 bg-white/95 px-3 py-1 font-mono text-[12px] font-medium text-[#185A66] backdrop-blur-sm">
              Selected lane: Air Express · Day 4 · $3,800
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
