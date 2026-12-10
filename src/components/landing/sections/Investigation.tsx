"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { INVESTIGATION_CONTENT } from "@/components/landing/content";

export const INVESTIGATION_STOP = INVESTIGATION_CONTENT.stop;

export function InvestigationSection({ progress }: { progress: number }) {
  return (
    <section
      id={INVESTIGATION_STOP.id}
      className="relative border-t border-black/[0.06] py-20 sm:py-24"
    >
      <div className="relative z-20 mx-auto grid max-w-[1120px] grid-cols-1 items-start gap-12 px-5 pl-[88px] md:grid-cols-12 md:pl-8 sm:px-8">
        {/* Copy column (right on desktop to give S-curve detour room on left) */}
        <div className="max-w-[520px] space-y-5 md:order-2 md:col-span-5">
          <h2 className="text-[clamp(28px,4vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#111111]">
            {INVESTIGATION_CONTENT.headline}
          </h2>
          <p className="text-[18px] leading-[1.6] text-[#555555]">
            {INVESTIGATION_CONTENT.sub}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {INVESTIGATION_CONTENT.chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-black/[0.08] bg-white px-3.5 py-1 font-mono text-[12px] text-[#111111]"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        {/* Visual column: 6 tool cards lighting up amber as truck passes */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:order-1 md:col-span-7">
          {INVESTIGATION_CONTENT.tools.map((tool) => {
            const lit = progress >= tool.triggerAt;
            return (
              <div
                key={tool.name}
                className={`rounded-[20px] border bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] transition-colors duration-300 ${
                  tool.quarantined
                    ? "border-dashed border-[#E5484D]"
                    : lit
                      ? "border-[#E5A93C]"
                      : "border-black/[0.08]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium text-[#111111]">
                    {tool.name}
                  </span>
                  {tool.quarantined ? (
                    <span className="rounded-full border border-dashed border-[#E5484D] bg-[#E5484D]/10 px-2.5 py-0.5 font-mono text-[12px] font-medium text-[#9F1D22]">
                      Quarantined
                    </span>
                  ) : (
                    <span
                      className={`inline-flex size-5 items-center justify-center rounded-full transition-colors ${
                        lit
                          ? "bg-[#E5A93C] text-[#111111]"
                          : "bg-[#F0EDE8] text-[#555555]"
                      }`}
                    >
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <pre
                  className={`mt-3 overflow-x-auto rounded-[10px] p-2.5 font-mono text-[12px] leading-[1.45] transition-colors duration-300 ${
                    tool.quarantined
                      ? "bg-[#E5484D]/[0.06] text-[#9F1D22]"
                      : lit
                        ? "bg-[#E5A93C]/12 text-[#111111]"
                        : "bg-[#F7F5F2] text-[#555555]"
                  }`}
                >
                  <code>{tool.json}</code>
                </pre>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dedicated open road bay for Investigation + Detour */}
      <div className="mx-auto mt-10 max-w-[1120px] px-5 pl-[88px] md:pl-8 sm:px-8">
        <div className="grid grid-cols-12 items-end">
          <div
            data-road-anchor="investigation"
            className="col-span-12 flex h-36 items-end justify-center md:col-span-7"
          >
            <span className="mb-2 rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 font-mono text-[12px] text-[#555555] backdrop-blur-sm">
              Bypassing quarantined note · 6 read-only facts verified
            </span>
          </div>
          <div className="col-span-12 md:col-span-5" />
        </div>
      </div>
    </section>
  );
}
