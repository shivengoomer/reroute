"use client";

import * as React from "react";
import { Lock, Unlock } from "lucide-react";
import { GATE_CONTENT } from "@/components/landing/content";

export const GATE_STOP = GATE_CONTENT.stop;

export function GateSection({
  approved,
  onApprove,
}: {
  approved: boolean;
  onApprove: () => void;
}) {
  const [typedLen, setTypedLen] = React.useState(0);

  React.useEffect(() => {
    if (!approved) return;
    const target = GATE_CONTENT.token.length;
    const id = setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= target) {
          clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 24);
    return () => clearInterval(id);
  }, [approved]);

  return (
    <section
      id={GATE_STOP.id}
      className="relative border-t border-black/[0.06] py-20 sm:py-24"
    >
      <div className="relative z-20 mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-12 px-5 pl-[88px] md:grid-cols-12 md:pl-8 sm:px-8">
        {/* Copy column (right on desktop so truck stops at gate on left) */}
        <div className="max-w-[520px] space-y-5 md:order-2 md:col-span-5">
          <h2 className="text-[clamp(28px,4vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#111111]">
            {GATE_CONTENT.headline}
          </h2>
          <p className="text-[18px] leading-[1.6] text-[#555555]">
            {GATE_CONTENT.sub}
          </p>
        </div>

        {/* Visual column (left): Flattened gate approval card */}
        <div className="md:order-1 md:col-span-7">
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
              <div className="inline-flex items-center gap-2 font-mono text-[12px] text-[#555555]">
                {approved ? (
                  <Unlock className="size-4 text-[#185A66]" aria-hidden="true" />
                ) : (
                  <Lock className="size-4 text-[#B42328]" aria-hidden="true" />
                )}
                <span>{approved ? "Gate lifted" : "Gate closed"}</span>
              </div>

              <svg
                viewBox="0 0 110 28"
                className="h-6 w-24"
                aria-hidden="true"
              >
                <rect x="88" y="10" width="12" height="16" rx="2" fill="#111111" />
                <g
                  style={{
                    transform: approved ? "rotate(68deg)" : "rotate(0deg)",
                    transformOrigin: "92px 15px",
                    transition: "transform 480ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                  }}
                >
                  <rect
                    x="12"
                    y="12.5"
                    width="80"
                    height="5"
                    rx="2.5"
                    fill={approved ? "#3AA6B9" : "#E5484D"}
                  />
                  <circle cx="92" cy="15" r="3.5" fill="#111111" stroke="#FFFFFF" strokeWidth="1.2" />
                </g>
              </svg>

              {approved && (
                <span className="rounded-full bg-[#111111] px-3 py-1 font-mono text-[12px] font-medium text-white">
                  {GATE_CONTENT.badge}
                </span>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-[18px] font-semibold text-[#111111]">
                  {GATE_CONTENT.route}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-[#555555]">
                  {GATE_CONTENT.runId}
                </p>
              </div>
              <p className="font-mono text-[32px] font-semibold tracking-tight text-[#111111]">
                {GATE_CONTENT.quote}
              </p>
            </div>

            {approved ? (
              <div className="mt-5 border-t border-black/[0.06] pt-4">
                <p className="text-[12px] text-[#555555]">HMAC approval token</p>
                <p className="mt-1 font-mono text-[13px] text-[#111111]">
                  {GATE_CONTENT.token.slice(0, typedLen)}
                </p>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[12px] text-[#555555]">
                  Truck holds until approved
                </span>
                <button
                  type="button"
                  onClick={onApprove}
                  className="inline-flex h-11 items-center rounded-full bg-[#111111] px-6 text-[14px] font-medium text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  Approve exact quote
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated open road bay for Gate checkpoint */}
      <div className="mx-auto mt-10 max-w-[1120px] px-5 pl-[88px] md:pl-8 sm:px-8">
        <div className="grid grid-cols-12 items-end">
          <div
            data-road-anchor="gate"
            className="col-span-12 flex h-36 items-end justify-center md:col-span-7"
          >
            <span className="mb-2 rounded-full border border-black/[0.08] bg-white/95 px-3 py-1 font-mono text-[12px] text-[#555555] backdrop-blur-sm">
              {approved ? "Gate lifted · Cleared for dispatch" : "Checkpoint · Awaiting operator approval"}
            </span>
          </div>
          <div className="col-span-12 md:col-span-5" />
        </div>
      </div>
    </section>
  );
}
