"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { ProductVideo } from "./ProductVideo";
import { RecoveryComparison, type ComparisonRoute } from "./RecoveryComparison";

const holdCents = 600000;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const money = (cents: number) => usd.format(cents / 100);
const routes: readonly ComparisonRoute[] = [
  {
    id: "air",
    label: "Air",
    etaDay: 4,
    priceCents: 380000,
    penaltyCents: 0,
    totalCents: 380000,
  },
  {
    id: "road",
    label: "Road",
    etaDay: 6,
    priceCents: 240000,
    penaltyCents: 150000,
    totalCents: 390000,
  },
  {
    id: "rail",
    label: "Rail",
    etaDay: 7,
    priceCents: 120000,
    penaltyCents: 300000,
    totalCents: 420000,
  },
];
const steps = [
  {
    title: "Verify the facts",
    short: "Verify",
    caption: "Start with a source you can check.",
    scene: "recovery-team",
  },
  {
    title: "Compare the options",
    short: "Compare",
    caption: "Put the quote and the cost of waiting side by side.",
    scene: "route-options",
  },
  {
    title: "Make the call",
    short: "Approve",
    caption: "The next move still belongs to you.",
    scene: "approval-checkpoint",
  },
] as const;

export function RecoveryStory() {
  const [stage, setStage] = useState<0 | 1 | 2>(1);
  const [budgetCents, setBudgetCents] = useState(450000);
  const [checkpoint, setCheckpoint] = useState(false);
  const selectedStep = steps[stage];
  const reduceMotion = useReducedMotion();
  const entry = reduceMotion ? false : { opacity: 0, y: 6 };
  const recommended = routes
    .filter(
      (route) =>
        route.totalCents <= budgetCents && route.totalCents <= holdCents,
    )
    .reduce<ComparisonRoute | null>(
      (best, route) =>
        !best || route.totalCents < best.totalCents ? route : best,
      null,
    );

  function select(next: 0 | 1 | 2) {
    setStage(next);
    setCheckpoint(false);
  }

  return (
    <section id="how-it-works" className="scroll-mt-28 text-[#292722]">
      <div className="mb-9 flex flex-col justify-between gap-5 sm:flex-row sm:items-end sm:gap-12">
        <h2 className="max-w-[530px] text-[clamp(32px,3.8vw,48px)] font-medium leading-[1.1] tracking-[-.045em]">
          A better next move.
          <br />
          <span className="text-[#958a79]">Every step accounted for.</span>
        </h2>
        <p className="max-w-[310px] text-[13px] leading-[1.8] text-[#918575]">
          One delayed shipment, three possible routes.
          <br />
          Follow the case from a carrier update to a decision your team can
          stand behind.
        </p>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-[#e5ded2] bg-[#fffefa] shadow-[0_12px_50px_-35px_#57472d35]">
        <div
          className="grid grid-cols-3 border-b border-[#e8e1d6]"
          role="group"
          aria-label="Recovery workflow stages"
        >
          {steps.map((step, index) => (
            <button
              key={step.title}
              type="button"
              onClick={() => select(index === 0 ? 0 : index === 1 ? 1 : 2)}
              aria-pressed={stage === index}
              className={`relative flex min-h-[72px] items-center justify-center gap-2 px-2 text-[12px] transition-[background-color,color,scale] motion-safe:active:scale-[.985] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#667969] sm:gap-3 ${stage === index ? "bg-[#f4f0e8] text-[#39362e]" : "text-[#a19583] hover:bg-[#faf7f1]"}`}
            >
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-full border text-[9px] ${stage === index ? "border-[#8f9481] bg-[#eaeadd] text-[#65705a]" : "border-[#dfd6c8]"}`}
              >
                0{index + 1}
              </span>
              <span className="hidden sm:inline">{step.title}</span>
              <span className="sm:hidden">{step.short}</span>
              {stage === index && (
                <motion.span
                  layoutId="recovery-stage-line"
                  transition={{ duration: 0.25 }}
                  className="absolute inset-x-5 bottom-0 h-px bg-[#78856e] sm:inset-x-8"
                />
              )}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-[.85fr_1.15fr]">
          <div className="flex flex-col border-b border-[#e8e1d6] bg-[#f2ede3] p-5 sm:p-7 lg:border-b-0 lg:border-r">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-[10px] text-[#9a8c76]">
              <span className="uppercase tracking-[.1em]">
                The recovery, in motion
              </span>
              <span>0{stage + 1} / 03</span>
            </div>
            <motion.div
              key={selectedStep.scene}
              initial={entry}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.23 }}
            >
              <ProductVideo scene={selectedStep.scene} />
            </motion.div>
            <div className="mt-6 border-t border-[#ded5c5] pt-6">
              <p className="text-[11px] text-[#9b8d76]">Sample route</p>
              <div className="mt-2 flex items-center gap-3 text-[20px] font-medium tracking-[-.035em]">
                Rotterdam{" "}
                <ArrowRight
                  size={16}
                  className="text-[#b09d7d]"
                  aria-hidden="true"
                />{" "}
                Munich
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-5 text-xs">
                <div>
                  <dt className="text-[#a0927c]">Promised arrival</dt>
                  <dd className="mt-1.5 text-[#6a604f]">Day 5</dd>
                </div>
                <div>
                  <dt className="text-[#a0927c]">Updated arrival</dt>
                  <dd className="mt-1.5 text-[#a47962]">Day 9 · 4 days late</dd>
                </div>
              </dl>
              <p className="mt-5 max-w-[320px] text-[12px] leading-[1.8] text-[#a0927c]">
                {selectedStep.caption}
              </p>
            </div>
            <div className="mt-auto pt-7 text-[10px] leading-relaxed text-[#ad9e88]">
              Interactive example. Sample facts and quotes.
              <br />
              No actual shipment is booked here.
            </div>
          </div>

          <div className="flex min-w-0 flex-col p-5 sm:p-7 lg:p-8">
            <motion.div
              key={stage}
              initial={entry}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.23 }}
              className="flex-1 lg:min-h-[420px]"
            >
              {stage === 1 ? (
                <RecoveryComparison
                  budgetCents={budgetCents}
                  onBudgetChange={setBudgetCents}
                  routes={routes}
                  recommended={recommended}
                  holdCents={holdCents}
                />
              ) : stage === 0 ? (
                <div className="flex-1">
                  <p className="text-[10px] uppercase tracking-[.12em] text-[#a09480]">
                    01 / Source review
                  </p>
                  <h3
                    className="mt-5 text-[30px] leading-[1.15] tracking-[-.025em]"
                    style={{ fontFamily: "Georgia, serif" }}
                  >
                    Good decisions start
                    <br />
                    with checked facts.
                  </h3>
                  <div className="my-6 border-y border-[#e6dfd3] py-5">
                    <p className="flex items-center gap-2 text-[10px] text-[#a39278]">
                      <FileText size={12} aria-hidden="true" />
                      CARRIER UPDATE · SAMPLE
                    </p>
                    <blockquote className="mt-3 text-sm leading-[1.8] text-[#746957]">
                      “Estimated arrival is now day 9. The delivery commitment
                      remains day 5.”
                    </blockquote>
                  </div>
                  <dl className="divide-y divide-[#ece5da]">
                    {[
                      { label: "Recovery budget", value: money(budgetCents) },
                      {
                        label: "SLA penalty",
                        value: `${money(150000)} / late day`,
                      },
                      { label: "Supplied quotes", value: "Air, road and rail" },
                    ].map((fact) => (
                      <div
                        key={fact.label}
                        className="flex items-center justify-between gap-3 py-4 text-xs"
                      >
                        <dt className="text-[#9a8b75]">{fact.label}</dt>
                        <dd className="flex items-center gap-2 text-[#605745]">
                          <Check
                            size={12}
                            className="text-[#7d9079]"
                            aria-hidden="true"
                          />
                          {fact.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-6 text-xs leading-[1.8] text-[#a09179]">
                    In your workspace, you verify these details against the
                    source before an investigation can start.
                  </p>
                </div>
              ) : (
                <div className="flex-1">
                  <p className="text-[10px] uppercase tracking-[.12em] text-[#a09480]">
                    03 / Human checkpoint
                  </p>
                  <h3
                    className="mt-5 text-[30px] leading-[1.15] tracking-[-.025em]"
                    style={{ fontFamily: "Georgia, serif" }}
                  >
                    {recommended
                      ? "A proposal, until you approve."
                      : "No fit. No forced booking."}
                  </h3>
                  <p className="mt-4 text-[13px] leading-[1.8] text-[#978973]">
                    {recommended
                      ? "You review a specific route and price, supported by the evidence behind the recommendation."
                      : "The least expensive supplied option exceeds this budget. A person needs to review the next step."}
                  </p>
                  <dl className="mt-7 divide-y divide-[#e7dfd2] border-y border-[#e7dfd2]">
                    {[
                      {
                        label: "Proposed next move",
                        value: recommended
                          ? `${recommended.label} · arrival day ${recommended.etaDay}`
                          : "Escalate for review",
                      },
                      {
                        label: "Expected total",
                        value: recommended
                          ? money(recommended.totalCents)
                          : "No eligible route",
                      },
                      { label: "Your budget", value: money(budgetCents) },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex justify-between gap-4 py-4 text-xs"
                      >
                        <dt className="text-[#9b8b73]">{row.label}</dt>
                        <dd className="font-medium text-[#665b47]">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <button
                    type="button"
                    onClick={() => setCheckpoint(!checkpoint)}
                    aria-expanded={checkpoint}
                    className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d9cfbd] px-4 text-xs text-[#72634d] hover:bg-[#f5f0e7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#667969]"
                  >
                    <LockKeyhole size={13} aria-hidden="true" />
                    What requires my approval?
                  </button>
                  {checkpoint && (
                    <p className="mt-4 border-l-2 border-[#a0ad95] pl-4 text-xs leading-[1.8] text-[#97866d]">
                      The exact case revision, route and cost. Changed facts
                      invalidate the proposal. Current carrier bookings are
                      simulated, and this page performs no approval.
                    </p>
                  )}
                </div>
              )}
            </motion.div>
            <div className="mt-6 flex min-h-14 items-end justify-between gap-3 border-t border-[#e7dfd2] pt-5">
              {stage > 0 ? (
                <button
                  type="button"
                  onClick={() => select(stage === 2 ? 1 : 0)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full px-2 text-[11px] text-[#a19076] focus-visible:outline-2 focus-visible:outline-[#667969]"
                >
                  <ArrowLeft size={12} aria-hidden="true" />
                  Previous
                </button>
              ) : (
                <span className="text-[10px] text-[#ab9a7f]">
                  Facts before assumptions.
                </span>
              )}
              {stage < 2 ? (
                <button
                  type="button"
                  onClick={() => select(stage === 0 ? 1 : 2)}
                  className="inline-flex min-h-10 items-center gap-3 rounded-full bg-[#302d26] px-5 text-[11px] font-medium text-[#fffdf7] transition-[background-color,scale] motion-safe:active:scale-[.97] hover:bg-[#4b4539] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#667969]"
                >
                  {stage === 0
                    ? "Compare options"
                    : recommended
                      ? "Review this route"
                      : "Review escalation"}
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              ) : (
                <span className="text-[10px] text-[#a29074]">
                  Your decision. Recorded with the case.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
