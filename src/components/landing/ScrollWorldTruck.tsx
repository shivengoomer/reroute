'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Chapter = {
  id: string;
  accent: string;
  eyebrow: string;
  title: string;
  body: string;
  tags: readonly string[];
  metricLabel: string;
  metricValue: string;
  subMetric: string;
};

const CHAPTERS: readonly Chapter[] = [
  {
    id: 'delay',
    accent: '#f34a60',
    eyebrow: '01 — The delay',
    title: 'A 4-day port slip is $6,000 in SLA penalties.',
    body: 'SHP-2048 (Rotterdam → Munich) is pushed to Day 9 against a Day 5 deadline. Every day waiting costs $1,500.',
    tags: ['Day 9 ETA', 'Day 5 SLA', '$6,000 exposure'],
    metricLabel: 'Hold Exposure',
    metricValue: '$6,000',
    subMetric: '4 days past SLA',
  },
  {
    id: 'investigate',
    accent: '#eaa700',
    eyebrow: '02 — The investigation',
    title: 'Six read-only tools. Zero guessed numbers.',
    body: 'The agent queries carrier status, SLA contracts, and alternate quotes over Streamable HTTP MCP. Untrusted carrier notes are quarantined.',
    tags: ['HTTP MCP', 'Zod validated', 'Injection quarantined'],
    metricLabel: 'Tool Boundary',
    metricValue: 'Read-Only',
    subMetric: '6 MCP checks',
  },
  {
    id: 'compare',
    accent: '#00bbcb',
    eyebrow: '03 — The decision',
    title: 'Air Express recovers the deadline for $3,800.',
    body: 'Server code prices every lane in integer cents: Air Express ($3,800) beats Road ($3,900), Rail ($4,200), and holding ($6,000).',
    tags: ['Integer cents', '$4,500 cap', 'Saves $2,200'],
    metricLabel: 'Recommended',
    metricValue: '$3,800',
    subMetric: 'Saves $2,200 · Day 4',
  },
  {
    id: 'approve',
    accent: '#151515',
    eyebrow: '04 — The gate',
    title: 'Nothing books until you approve the exact quote.',
    body: 'Investigation cannot book. Approving issues an HMAC-signed token bound to the exact route, quote, and run ID.',
    tags: ['Exact-price token', 'Simulated carrier', 'Auditable'],
    metricLabel: 'Approval Gate',
    metricValue: 'Verified',
    subMetric: 'HMAC exact-price lock',
  },
];

export function ScrollWorldTruck({ signedIn }: { signedIn: boolean }) {
  const rootRef = React.useRef<HTMLElement>(null);
  const timelineRef = React.useRef<gsap.core.Timeline | null>(null);
  const chapterIndexRef = React.useRef(0);
  const [chapter, setChapter] = React.useState(0);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const panels = gsap.utils.toArray<HTMLElement>('[data-sw-panel]', root);
      const sky = root.querySelector<HTMLElement>('[data-sw-sky]');
      const world = root.querySelector<HTMLElement>('[data-sw-world]');
      const truck = root.querySelector<HTMLElement>('[data-sw-truck]');
      const fg = root.querySelector<HTMLElement>('[data-sw-foreground]');
      const routePath = root.querySelector<SVGPathElement>('[data-sw-route-active]');
      const progress = root.querySelector<HTMLElement>('[data-sw-progress]');
      const hint = root.querySelector<HTMLElement>('[data-sw-hint]');

      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference) and (min-height: 540px)',
          static: '(prefers-reduced-motion: reduce), (max-height: 539px)',
          mobile: '(max-width: 767px)',
        },
        (context) => {
          if (context.conditions?.static) {
            root.dataset.mode = 'static';
            gsap.set(panels, { clearProps: 'all' });
            return;
          }

          root.dataset.mode = 'flight';
          const mobile = Boolean(context.conditions?.mobile);

          if (routePath) {
            const len = routePath.getTotalLength();
            gsap.set(routePath, { strokeDasharray: len, strokeDashoffset: len });
          }

          gsap.set(panels.slice(1), {
            autoAlpha: 0,
            y: 28,
            filter: 'blur(6px)',
          });
          gsap.set(panels[0], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
          gsap.set(sky, { scale: 1, yPercent: 0 });
          gsap.set(world, { scale: 1, xPercent: 0, yPercent: 0 });
          gsap.set(truck, {
            xPercent: mobile ? -10 : -22,
            y: 8,
            scale: mobile ? 0.88 : 0.9,
          });
          gsap.set(fg, { scale: 1, opacity: 0.7 });
          gsap.set(progress, { scaleX: 0, transformOrigin: 'left center' });

          const tl = gsap.timeline({
            defaults: { ease: 'power2.inOut' },
            scrollTrigger: {
              id: 'scroll-world-flight',
              trigger: root,
              start: 'top top',
              end: () => `+=${window.innerHeight * (mobile ? 3.2 : 4.0)}`,
              pin: true,
              scrub: 0.85,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const p = self.progress;
                const next = p < 0.22 ? 0 : p < 0.48 ? 1 : p < 0.75 ? 2 : 3;
                if (next !== chapterIndexRef.current) {
                  chapterIndexRef.current = next;
                  setChapter(next);
                }
              },
            },
          });

          timelineRef.current = tl;

          // Continuous 4-layer stereoscopic depth flight
          tl.addLabel('scene-0', 0).to({}, { duration: 0.45 });

          if (hint) {
            tl.to(hint, { autoAlpha: 0, duration: 0.3 }, 0.15);
          }

          // Scene 0 -> 1: Focal push into port + foreground markers sweep past camera
          tl.to(
            panels[0],
            { autoAlpha: 0, y: -24, filter: 'blur(6px)', duration: 0.32 },
            0.45,
          )
            .fromTo(
              panels[1],
              { autoAlpha: 0, y: 28, filter: 'blur(6px)' },
              { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.42 },
              0.68,
            )
            .to(sky, { scale: 1.04, yPercent: -2, duration: 0.95 }, 0.45)
            .to(world, { scale: 1.12, xPercent: -4, yPercent: -2, duration: 0.95 }, 0.45)
            .to(
              truck,
              {
                xPercent: mobile ? -1 : -3,
                y: 2,
                scale: mobile ? 0.95 : 1.0,
                duration: 0.95,
              },
              0.45,
            )
            .to(fg, { scale: 1.18, opacity: 0.95, duration: 0.95 }, 0.45)
            .addLabel('scene-1', 1.2);

          // Scene 1 -> 2: Highway corridor sweep + truck accelerates into foreground
          tl.to(
            panels[1],
            { autoAlpha: 0, y: -24, filter: 'blur(6px)', duration: 0.32 },
            1.6,
          )
            .fromTo(
              panels[2],
              { autoAlpha: 0, y: 28, filter: 'blur(6px)' },
              { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.42 },
              1.82,
            )
            .to(sky, { scale: 1.08, yPercent: -4, duration: 1.0 }, 1.6)
            .to(world, { scale: 1.25, xPercent: -9, yPercent: -4, duration: 1.0 }, 1.6)
            .to(
              truck,
              {
                xPercent: mobile ? 8 : 16,
                y: -3,
                scale: mobile ? 1.02 : 1.12,
                duration: 1.0,
              },
              1.6,
            )
            .to(fg, { scale: 1.38, opacity: 0.35, duration: 1.0 }, 1.6)
            .addLabel('scene-2', 2.35);

          // Scene 2 -> 3: Settle into terminal approval dock
          tl.to(
            panels[2],
            { autoAlpha: 0, y: -24, filter: 'blur(6px)', duration: 0.32 },
            2.75,
          )
            .fromTo(
              panels[3],
              { autoAlpha: 0, y: 28, filter: 'blur(6px)' },
              { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.42 },
              2.95,
            )
            .to(sky, { scale: 1.05, yPercent: -2, duration: 0.95 }, 2.75)
            .to(world, { scale: 1.18, xPercent: -12, yPercent: -2, duration: 0.95 }, 2.75)
            .to(
              truck,
              {
                xPercent: mobile ? 3 : 8,
                y: 0,
                scale: mobile ? 0.96 : 1.04,
                duration: 0.95,
              },
              2.75,
            )
            .to(fg, { scale: 1.12, opacity: 0.8, duration: 0.95 }, 2.75)
            .addLabel('scene-3', 3.55)
            .to({}, { duration: 0.45 });

          const totalDur = tl.duration();
          if (routePath) {
            tl.to(routePath, { strokeDashoffset: 0, ease: 'none', duration: totalDur }, 0);
          }
          tl.to(progress, { scaleX: 1, ease: 'none', duration: totalDur }, 0);

          return () => {
            timelineRef.current = null;
            delete root.dataset.mode;
          };
        },
      );

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  function jumpToScene(index: number) {
    const tl = timelineRef.current;
    if (!tl?.scrollTrigger) return;
    const st = tl.scrollTrigger;
    const labelTime = tl.labels[`scene-${index}`] ?? 0;
    const targetY = st.start + (labelTime / tl.duration()) * (st.end - st.start);
    window.scrollTo({
      top: targetY,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }

  const active = CHAPTERS[chapter];

  return (
    <section
      ref={rootRef}
      aria-label="Continuous shipment recovery world"
      className="relative h-[100svh] min-h-[620px] overflow-hidden bg-[#f7f6f2] text-[#151515]"
      style={{ perspective: '1200px' }}
    >
      {/* Layer 0: Atmospheric Sky Wash (Slowest parallax) */}
      <div
        data-sw-sky
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-4%] z-0 will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse at 85% 15%, rgba(238,255,255,0.85), transparent 50%), radial-gradient(ellipse at 12% 80%, rgba(255,247,224,0.8), transparent 48%)',
        }}
      />

      {/* Layer 1: Background Port World (Focal zoom + horizontal camera pan) */}
      <div
        data-sw-world
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-8%] z-[1] will-change-transform"
      >
        <Image
          src="/images/port-scene.png"
          alt=""
          fill
          priority
          sizes="125vw"
          className="object-cover object-center opacity-75"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(247,246,242,0.92) 0%, rgba(247,246,242,0.28) 46%, rgba(247,246,242,0.94) 100%)',
          }}
        />
      </div>

      {/* Layer 2a: Scrubbed Corridor Vector Path */}
      <svg
        viewBox="0 0 1200 180"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[13%] z-[5] h-24 w-full opacity-85"
      >
        <defs>
          <linearGradient id="sw-corridor-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f34a60" />
            <stop offset="50%" stopColor="#eaa700" />
            <stop offset="100%" stopColor="#00bbcb" />
          </linearGradient>
        </defs>
        <path
          d="M 40 130 Q 340 70, 620 110 T 1160 85"
          fill="none"
          stroke="#dcd8d0"
          strokeWidth="3"
          strokeDasharray="8 10"
        />
        <path
          data-sw-route-active
          d="M 40 130 Q 340 70, 620 110 T 1160 85"
          fill="none"
          stroke="url(#sw-corridor-grad)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>

      {/* Layer 2b: Hero Freight Truck Object */}
      <div
        data-sw-truck
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[12%] z-10 flex justify-center will-change-transform sm:bottom-[14%]"
      >
        <Image
          src="/images/reroute-truck.png"
          alt=""
          width={1920}
          height={819}
          priority
          sizes="(max-width: 767px) 92vw, 66vw"
          className="h-auto w-[86vw] max-w-[840px] drop-shadow-[0_28px_32px_rgba(21,21,21,0.24)]"
        />
      </div>

      {/* Layer 3: Foreground Depth Framing Markers (Fastest parallax) */}
      <div
        data-sw-foreground
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[15] will-change-transform"
      >
        <div className="hidden lg:block absolute right-12 bottom-[28%] rounded-2xl border border-white/70 bg-white/65 px-4 py-3 backdrop-blur-md shadow-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#646567]">
            Corridor
          </p>
          <p className="mt-0.5 font-sora text-[13px] font-medium text-[#151515]">
            Rotterdam → Munich
          </p>
        </div>
      </div>

      {/* Top-Right Live Scrubbed Telemetry Pill */}
      <div className="pointer-events-none absolute top-24 right-5 z-20 hidden md:block lg:right-10">
        <div className="rounded-2xl border border-white/75 bg-white/80 px-4 py-3 backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,0.12)]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#646567]">
            {active.metricLabel}
          </p>
          <p className="mt-0.5 font-sora text-[22px] font-medium tracking-[-0.02em] text-[#151515]">
            {active.metricValue}
          </p>
          <p className="text-[11px] font-medium text-[#006772]">{active.subMetric}</p>
        </div>
      </div>

      {/* Pinned Chapter Copy Panels */}
      <div className="relative z-20 mx-auto h-full max-w-[1160px] px-5 pt-24 sm:px-10 sm:pt-28">
        {CHAPTERS.map((item, idx) => (
          <article
            key={item.id}
            data-sw-panel
            className="absolute inset-x-5 top-24 max-w-[580px] sm:inset-x-10 sm:top-28"
          >
            <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#5a5854]">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: item.accent }}
              />
              {item.eyebrow}
            </p>
            <h1 className="mt-3 font-sora text-[34px] font-medium leading-[1.06] tracking-[-0.035em] text-[#151515] sm:text-[52px]">
              {item.title}
            </h1>
            <p className="mt-4 max-w-[500px] text-[15px] leading-[1.6] text-[#3a3b3c] sm:text-[17px]">
              {item.body}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/80 bg-white/80 px-3 py-1 text-[12px] font-medium text-[#151515] backdrop-blur-md"
                >
                  {tag}
                </span>
              ))}
            </div>
            {idx === 0 || idx === 3 ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-[#151515] px-6 text-[13px] font-semibold text-white hover:bg-black"
                >
                  <Link href={signedIn ? '/dashboard' : '/console?scenario=express'}>
                    {signedIn ? 'Open workspace' : 'Run Scenario 1'}
                    <ArrowRight className="ml-1.5 size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 rounded-full border-[#d6d2c9] bg-white/90 px-5 text-[13px] font-medium text-[#151515] hover:border-[#151515]"
                >
                  <Link href="/evals">View 6/6 Evals</Link>
                </Button>
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {/* Bottom HUD: Chapter Switcher + Scroll Hint + Progress Rail */}
      <div className="absolute inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/75 backdrop-blur-xl">
        <div
          data-sw-progress
          aria-hidden="true"
          className="h-[2px] w-full bg-[#151515]"
        />
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 px-5 py-3 sm:px-10">
          <div className="flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Flight scenes">
            {CHAPTERS.map((item, idx) => {
              const isCurrent = chapter === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => jumpToScene(idx)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                    isCurrent
                      ? 'bg-[#151515] text-white'
                      : 'text-[#5a5854] hover:bg-[#f0ede6] hover:text-[#151515]'
                  }`}
                >
                  <span className="opacity-70">0{idx + 1}</span>
                  <span className="hidden sm:inline">{item.eyebrow.split('— ')[1]}</span>
                </button>
              );
            })}
          </div>

          <span
            data-sw-hint
            className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-[#5a5854]"
          >
            Scroll <ArrowDown className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </section>
  );
}
