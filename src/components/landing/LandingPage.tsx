"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig, useScroll } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  FileText,
  LockKeyhole,
  Route,
  ShieldCheck,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { LandingMegaNav } from "./LandingMegaNav";
import { LandingFooter } from "./LandingFooter";
import { ProductVideo } from "./ProductVideo";
import { AmbientSound } from "./AmbientSound";
import { HeroBackdrop } from "./HeroBackdrop";
import { RerouteOpening } from "./RerouteOpening";
import { RecoveryStory } from "./RecoveryStory";
import { SpotlightCard } from "./react-bits/SpotlightCard";
import { Magnet } from "./react-bits/Magnet";
import "./landing.css";

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.46, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const questions = [
  [
    "What does Reroute actually do?",
    "Reroute helps your operations team investigate a delayed shipment, compare supplied quotes against SLA penalties and budget, review a recommendation, and verify the outcome. Each recovery case keeps the evidence and decisions together.",
  ],
  [
    "Can the AI book a shipment without me?",
    "No. Investigation tools are read-only. A reroute requires explicit approval bound to the exact route, cost and case revision. Carrier booking is currently simulated; it does not dispatch actual freight.",
  ],
  [
    "Where do shipment facts and quotes come from?",
    "You supply carrier updates, shipment details, SLA terms and quotes through a supported file, pasted text or manual entry. You verify the facts before analysis. Road and weather signals are supporting information, with their source and availability shown in the workspace.",
  ],
  [
    "What if the information is missing or the budget is too small?",
    "Missing or ambiguous facts need your confirmation. The agent can ask a focused question. If no option fits the budget, the case can escalate instead of creating an unauthorized booking.",
  ],
  [
    "Is the example on this page running live AI?",
    "No. The interactive scenes illustrate the workflow using clearly labelled sample inputs. In your private workspace, you can compare your own quotes using cost rules or run an AI investigation when a model is configured.",
  ],
];

function SourcePreview() {
  const [format, setFormat] = useState("PDF");
  return (
    <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-[18px] bg-[#f4f1e9] p-6">
      <div
        aria-hidden="true"
        className="absolute left-8 top-10 h-36 w-40 rotate-[-9deg] rounded-xl border border-[#e1ddd3] bg-[#faf8f1]"
      />
      <div className="relative w-full max-w-64 rotate-[3deg] rounded-xl border border-[#e7e3da] bg-white p-5 shadow-[0_14px_30px_-15px_#50422f30] transition-transform duration-300 group-hover/spotlight:rotate-0">
        <div className="flex items-center gap-2 text-xs text-[#82786b]">
          <FileText size={15} aria-hidden="true" />
          carrier-update.
          {format === "PDF" ? "pdf" : format === "CSV" ? "csv" : "txt"}
        </div>
        <div className="mt-4 space-y-2" aria-hidden="true">
          <div className="h-1.5 w-4/5 rounded bg-[#e9e7e1]" />
          <div className="h-1.5 w-3/5 rounded bg-[#e9e7e1]" />
          <div className="h-1.5 w-11/12 rounded bg-[#e9e7e1]" />
        </div>
        <div className="mt-5 flex items-center gap-2 rounded-lg bg-[#edf7f4] px-3 py-2 text-[11px] font-medium text-[#256257]">
          <CheckCheck size={14} aria-hidden="true" />
          Source attached. Ready to verify.
        </div>
      </div>
      <div
        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full border border-[#e5e1d8] bg-white p-1"
        role="group"
        aria-label="Example source format"
      >
        {["PDF", "CSV", "Text"].map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={format === item}
            onClick={() => setFormat(item)}
            className={`min-h-9 transition-[background-color,color,scale] motion-safe:active:scale-95 rounded-full px-4 text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-[#006772] ${format === item ? "bg-[#25231f] text-white" : "text-[#756e64]"}`}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

function EvidencePreview() {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="flex min-h-56 flex-col justify-center rounded-[18px] bg-[#edf3f2] p-5">
      <p className="mb-4 text-[10px] font-medium uppercase tracking-[.12em] text-[#6a837e]">
        Illustrative investigation
      </p>
      {["Shipment facts", "SLA and budget", "Supplied carrier quotes"].map(
        (name, index) => (
          <div
            key={name}
            className="mb-2 flex items-center gap-3 rounded-xl border border-white bg-white/80 px-3 py-2.5 text-xs text-[#506b65]"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-[#e2eeea]">
              <Check size={11} aria-hidden="true" />
            </span>
            {name}
            <span className="ml-auto font-mono text-[10px] text-[#82948d]">
              0{index + 1}
            </span>
          </div>
        ),
      )}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="example-tool-details"
        onClick={() => setExpanded(!expanded)}
        className="mt-1 min-h-10 rounded-md text-left text-xs font-medium text-[#006772] underline decoration-[#b9d5d0] underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006772]"
      >
        {expanded ? "Hide the tool boundary" : "Look inside the investigation"}{" "}
        <ArrowUpRight className="inline" size={12} aria-hidden="true" />
      </button>
      {expanded && (
        <p
          id="example-tool-details"
          className="mt-2 break-words rounded-lg bg-white/70 p-3 font-mono text-[10px] leading-relaxed text-[#526e66]"
        >
          get_shipment → get_sla_contract → search_alternate_routes →
          estimate_cost
          <br />
          <span className="font-sans">
            Read-only MCP tools. Booking stays outside the agent’s
            investigation.
          </span>
        </p>
      )}
    </div>
  );
}

export function LandingPage({ signedIn = false }: { signedIn?: boolean }) {
  const start = signedIn ? "/dashboard" : "/signup";
  const { scrollYProgress } = useScroll();
  return (
    <MotionConfig reducedMotion="user">
      <div className="reroute-landing min-h-screen overflow-x-clip bg-[#faf8f4] text-[#25231f]">
        <a
          href="#landing-main"
          className="sr-only z-50 rounded-full bg-[#25231f] px-5 py-3 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to main content
        </a>
        <div className="sticky top-0 z-40 py-3">
          <LandingMegaNav signedIn={signedIn} />
        </div>
        <motion.div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-[#7f978a] motion-reduce:hidden" style={{ scaleX: scrollYProgress }} />
        <RerouteOpening
          brandName="Reroute"
          durationMs={1150}
          holdMs={180}
          exitDurationMs={420}
          showPercentage
          showProgressBar
        />
        <AmbientSound />
        <main id="landing-main" tabIndex={-1} className="outline-none">
          <section
            className="relative px-5 pb-12 pt-16 text-center sm:px-8 sm:pb-20 sm:pt-20"
            aria-labelledby="hero-title"
          >
            <HeroBackdrop />
            <div className="relative mx-auto max-w-[1060px]">
              <h1
                id="hero-title"
                className="reroute-opening mx-auto max-w-[850px] text-[clamp(40px,5.3vw,72px)] font-medium leading-[1.04] tracking-[-.055em]"
              >
                Delayed shipment.
                <br />
                <span className="text-[#8a8276]">
                  A{" "}
                  <em
                    className="relative inline-block font-normal text-[#797064]"
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", serif',
                    }}
                  >
                    clear
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 170 28"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute -bottom-[.13em] -left-[5%] h-[.28em] w-[110%] overflow-visible"
                    >
                      <path
                        d="M4 14C42 7 115 7 165 12"
                        fill="none"
                        stroke="#c7a672"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <path
                        d="M12 21C55 16 112 16 155 19"
                        fill="none"
                        stroke="#c7a672"
                        strokeOpacity=".55"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </em>{" "}
                  way forward.
                </span>
              </h1>
              <p className="reroute-opening reroute-opening-copy mx-auto mt-6 max-w-[520px] text-[16px] leading-[1.7] text-[#787166] sm:text-[17px]">
                Turn a carrier update into a verified recovery plan.
                <br className="hidden sm:block" /> AI investigates the
                options. Your team makes the call.
              </p>
              <div className="reroute-opening reroute-opening-actions mt-7 flex flex-wrap items-center justify-center gap-3">
                <Magnet>
                  <Link
                    href={start}
                    className="clay-pill-dark inline-flex h-12 items-center gap-3 px-6 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
                  >
                    {signedIn ? "Open your workspace" : "Create your workspace"}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </Magnet>
                <a
                  href="#how-it-works"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-[#e5e0d7] bg-white/65 px-6 text-[13px] font-medium transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
                >
                  Take a closer look
                  <ArrowDown size={13} aria-hidden="true" />
                </a>
              </div>
              <ProductVideo
                scene="recovery-team"
                priority
                className="reroute-opening reroute-opening-film mx-auto mt-10 max-w-[1060px]"
              />
              <div className="mx-auto mt-5 flex max-w-[700px] flex-wrap justify-center gap-x-7 gap-y-3 border-t border-[#e7e2d9] pt-6 text-[11px] text-[#7d766b]">
                {[
                  { icon: FileText, label: "Your facts, verified first" },
                  { icon: Route, label: "Costs you can explain" },
                  { icon: LockKeyhole, label: "Your approval, always" },
                ].map(({ icon: Icon, label }) => (
                  <span key={label} className="inline-flex items-center gap-2">
                    <Icon
                      size={13}
                      className="text-[#a39680]"
                      aria-hidden="true"
                    />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <Reveal className="mx-auto max-w-[1160px] px-5 py-12 sm:px-8 sm:py-20">
            <RecoveryStory />
          </Reveal>

          <section
            id="features" tabIndex={-1}
            className="scroll-mt-28 px-5 py-16 sm:px-8 sm:py-24"
            aria-labelledby="features-title"
          >
            <div className="mx-auto max-w-[1096px]">
              <Reveal className="mx-auto mb-12 max-w-[620px] text-center">
                <p className="text-[10px] font-medium uppercase tracking-[.18em] text-[#a09684]">
                  SMALL DETAILS. CLEARER DECISIONS.
                </p>
                <h2
                  id="features-title"
                  className="mt-4 text-[clamp(30px,3.7vw,48px)] font-medium leading-[1.1] tracking-[-.045em]"
                >
                  Less chasing updates.
                  <br />
                  <span className="text-[#8a8276]">
                    More knowing what to do.
                  </span>
                </h2>
                <p className="mx-auto mt-5 max-w-[470px] text-sm leading-relaxed text-[#7c756b]">
                  One recovery case brings together the source, the
                  investigation, the trade-offs and the people who sign off.
                </p>
              </Reveal>
              <div className="grid gap-5 md:grid-cols-2">
                <Reveal>
                  <SpotlightCard
                    className="h-full p-5 sm:p-7"
                    color="rgba(221, 181, 103, .12)"
                  >
                    <SourcePreview />
                    <div className="px-1 pb-2 pt-7">
                      <span className="text-[10px] uppercase tracking-[.14em] text-[#a89470]">
                        01 / BRING THE CONTEXT
                      </span>
                      <h3 className="mt-2 text-xl font-medium tracking-[-.035em]">
                        From scattered files to shared facts.
                      </h3>
                      <p className="mt-3 max-w-[380px] text-[13px] leading-[1.7] text-[#80796e]">
                        Start with a PDF, CSV, JSON, pasted update or manual
                        entry. Free local parsing comes first. You confirm the
                        important details before AI investigates.
                      </p>
                    </div>
                  </SpotlightCard>
                </Reveal>
                <Reveal delay={0.08}>
                  <SpotlightCard className="h-full p-5 sm:p-7">
                    <EvidencePreview />
                    <div className="px-1 pb-2 pt-7">
                      <span className="text-[10px] uppercase tracking-[.14em] text-[#6e948c]">
                        02 / SEE THE WORK
                      </span>
                      <h3 className="mt-2 text-xl font-medium tracking-[-.035em]">
                        An investigation you can follow.
                      </h3>
                      <p className="mt-3 max-w-[380px] text-[13px] leading-[1.7] text-[#80796e]">
                        See tool calls, relevant results and concise progress as
                        the agent works. Stop an investigation or answer a
                        focused question when a fact is missing.
                      </p>
                    </div>
                  </SpotlightCard>
                </Reveal>
                <Reveal>
                  <SpotlightCard
                    className="h-full p-7 sm:p-8"
                    color="rgba(188, 113, 99, .08)"
                  >
                    <div className="flex items-start justify-between gap-6">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-[#eee6e1] bg-[#fbf5f1]">
                        <ShieldCheck
                          size={20}
                          className="text-[#b38374]"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="rounded-full bg-[#f6f2ed] px-3 py-1.5 text-[10px] text-[#9a8978]">
                        Permission built in
                      </span>
                    </div>
                    <h3 className="mt-6 text-xl font-medium tracking-[-.035em]">
                      Helpful AI. Firm boundaries.
                    </h3>
                    <p className="mt-3 text-[13px] leading-[1.7] text-[#80796e]">
                      Carrier notes are untrusted input. Costs are calculated in
                      code. Changed case details invalidate old proposals. No
                      option within budget? Escalate.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {[
                        "Verified inputs",
                        "Budget checks",
                        "Exact-price approval",
                      ].map((text) => (
                        <span
                          key={text}
                          className="rounded-full border border-[#eee8df] px-3 py-1.5 text-[10px] text-[#998b79]"
                        >
                          {text}
                        </span>
                      ))}
                    </div>
                  </SpotlightCard>
                </Reveal>
                <Reveal delay={0.08}>
                  <SpotlightCard
                    className="h-full p-7 sm:p-8"
                    color="rgba(109, 139, 141, .1)"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[.14em] text-[#879b96]">
                        A RECORD, NOT A BLACK BOX
                      </span>
                      <CheckCheck
                        size={19}
                        className="text-[#7b9d93]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-6 space-y-3 border-l border-[#e4ebe7] pl-5">
                      {[
                        "Facts verified by your team",
                        "Recommendation and evidence saved",
                        "Receipt reviewed before closure",
                      ].map((text, index) => (
                        <div
                          key={text}
                          className="relative flex items-center gap-3 text-xs text-[#7d847b]"
                        >
                          <span className="absolute -left-[25px] size-2 rounded-full border-2 border-white bg-[#9bb3a7]" />
                          <span className="font-mono text-[10px] text-[#b0b9ad]">
                            0{index + 1}
                          </span>
                          {text}
                        </div>
                      ))}
                    </div>
                    <h3 className="mt-6 text-xl font-medium tracking-[-.035em]">
                      Pick up where the case left off.
                    </h3>
                    <p className="mt-3 text-[13px] leading-[1.7] text-[#80796e]">
                      Saved cases, run history and action receipts stay
                      together. Outcome verification closes the loop without
                      pretending a booking means delivery.
                    </p>
                  </SpotlightCard>
                </Reveal>
              </div>
            </div>
          </section>

          <section
            id="human-control" tabIndex={-1}
            className="scroll-mt-28 px-5 py-12 sm:px-8 sm:py-20"
            aria-labelledby="control-title"
          >
            <Reveal className="mx-auto grid max-w-[1096px] items-center gap-10 rounded-[28px] border border-[#e9e3d7] bg-[#efebe2] p-7 sm:p-12 md:grid-cols-2">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[.18em] text-[#a09480]">
                  THE MOST IMPORTANT STEP IS YOURS
                </p>
                <h2
                  id="control-title"
                  className="mt-4 text-[clamp(30px,3.4vw,44px)] font-medium leading-[1.12] tracking-[-.045em]"
                >
                  AI can do the legwork.
                  <br />
                  <span className="text-[#8e8372]">
                    You keep the final say.
                  </span>
                </h2>
                <p className="mt-5 max-w-[390px] text-[14px] leading-[1.8] text-[#837969]">
                  Review the route, cost and risks before anything consequential
                  happens. Your exact approval is checked on the server, every
                  time.
                </p>
                <a
                  href="#how-it-works"
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg text-xs font-medium text-[#5b6356] underline decoration-[#bdc4b3] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#006772]"
                >
                  Explore the approval checkpoint
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
              <div className="mx-auto w-full max-w-[520px]">
                <ProductVideo scene="approval-checkpoint" />
                <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[#8b7c66]">
                  <LockKeyhole size={13} aria-hidden="true" />
                  Exact case. Exact route. Exact approved cost.
                </div>
              </div>
            </Reveal>
          </section>

          <section
            id="questions" tabIndex={-1}
            className="mx-auto grid max-w-[1096px] scroll-mt-28 gap-8 px-5 py-16 sm:px-8 sm:py-24 md:grid-cols-[.8fr_1.2fr] md:gap-20"
            aria-labelledby="faq-title"
          >
            <Reveal>
              <p className="text-[10px] font-medium uppercase tracking-[.18em] text-[#a09684]">
                A FEW GOOD QUESTIONS
              </p>
              <h2
                id="faq-title"
                className="mt-4 text-[36px] font-medium leading-[1.1] tracking-[-.045em]"
              >
                Before you
                <br />
                <span className="text-[#8a8276]">make your move.</span>
              </h2>
              <Image
                src="/media/reroute/faq-portrait.jpg"
                width={190}
                height={190}
                alt=""
                className="mt-6 size-[84px] rounded-full border border-[#e2d9cb] object-cover"
              />
            </Reveal>
            <Reveal delay={0.05}>
              <Accordion type="single" collapsible className="w-full">
                {questions.map(([question, answer], index) => (
                  <AccordionItem
                    key={question}
                    value={`question-${index}`}
                    className="border-[#e7e1d6]"
                  >
                    <AccordionTrigger className="py-5 text-[13px] font-medium text-[#5b5449] hover:no-underline">
                      {question}
                    </AccordionTrigger>
                    <AccordionContent className="max-w-[470px] text-[13px] leading-[1.8] text-[#8b8172]">
                      {answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Reveal>
          </section>

          <section className="px-5 pb-10 pt-6 text-center sm:px-8 sm:pb-16">
            <Reveal className="mx-auto max-w-[1096px] rounded-[28px] border border-[#e6dfd3] bg-[#f0ebe1] px-6 py-16 sm:py-20">
              <p className="text-[10px] font-medium uppercase tracking-[.18em] text-[#a3937a]">
                A BETTER NEXT MOVE
              </p>
              <h2 className="mt-4 text-[clamp(30px,4vw,48px)] font-medium leading-[1.08] tracking-[-.05em]">
                The next delay doesn’t need
                <br />
                to derail your day.
              </h2>
              <p className="mx-auto mt-5 max-w-[400px] text-sm leading-relaxed text-[#8b7d69]">
                Bring the update. Find your options.
                <br />
                Make a decision you can stand behind.
              </p>
              <div className="mt-7">
                <Magnet>
                  <Link
                    href={start}
                    className="clay-pill-dark inline-flex h-12 items-center gap-3 px-7 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772]"
                  >
                    {signedIn
                      ? "Back to your workspace"
                      : "Create your workspace"}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </Magnet>
              </div>
            </Reveal>
          </section>
        </main>
        <Reveal><LandingFooter signedIn={signedIn} /></Reveal>
      </div>
    </MotionConfig>
  );
}
