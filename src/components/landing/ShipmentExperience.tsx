"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Route,
  ShieldCheck,
} from "lucide-react";
import "./shipment-experience.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Quote = {
  carrier: string;
  mode: string;
  etaDays: number;
  totalCents: number;
  bookingCostCents: number;
};
export type ShipmentExample = {
  origin: string;
  destination: string;
  currentDays: number;
  deadlineDays: number;
  baselineCents: number;
  savingsCents: number;
  budgetCents: number;
  chosen: Quote;
  alternate: Quote;
};
const chapters = ["The next move", "Understand", "Compare", "You decide"];
const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value / 100);

export function ShipmentExperience({ example }: { example: ShipmentExample }) {
  const root = useRef<HTMLElement>(null);
  const animation = useRef<gsap.core.Timeline | null>(null);
  const chapterRef = useRef(0);
  const [chapter, setChapter] = useState(0);

  useGSAP(
    () => {
      const element = root.current;
      if (!element) return;
      const panels = gsap.utils.toArray<HTMLElement>(
        "[data-scene-panel]",
        element,
      );
      const mm = gsap.matchMedia();
      mm.add(
        {
          motion:
            "(prefers-reduced-motion: no-preference) and (min-height: 541px)",
          static: "(prefers-reduced-motion: reduce), (max-height: 540px)",
          mobile: "(max-width: 767px)",
        },
        (context) => {
          if (context.conditions?.static) {
            element.dataset.motion = "static";
            gsap.set(panels, { clearProps: "all" });
            return;
          }
          element.dataset.motion = "scroll";
          const mobile = Boolean(context.conditions?.mobile);
          const truck = element.querySelector("[data-scene-truck]");
          const landscape = element.querySelector("[data-scene-landscape]");
          gsap.set(panels.slice(1), { autoAlpha: 0, y: 55 });
          gsap.set(truck, {
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
            xPercent: -50,
            transformOrigin: "50% 80%",
          });
          gsap.set(landscape, { xPercent: 0, scale: 1 });
          gsap.set("[data-scene-progress]", {
            scaleX: 0,
            transformOrigin: "left",
          });
          const timeline = gsap.timeline({
            defaults: { ease: "power2.inOut" },
            scrollTrigger: {
              id: "shipment-experience",
              trigger: element,
              start: "top top",
              end: () => `+=${window.innerHeight * (mobile ? 3.1 : 3.5)}`,
              pin: true,
              scrub: 0.65,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const next =
                  self.progress < 0.19
                    ? 0
                    : self.progress < 0.46
                      ? 1
                      : self.progress < 0.73
                        ? 2
                        : 3;
                if (next !== chapterRef.current) {
                  chapterRef.current = next;
                  setChapter(next);
                }
              },
            },
          });
          animation.current = timeline;
          // The object and its surroundings share one camera-like timeline.
          // Each chapter gets a transition and a reading pause, in both directions.
          timeline.addLabel("chapter-0", 0).to({}, { duration: 0.65 });
          for (let index = 1; index < panels.length; index++) {
            const at = 0.65 + (index - 1) * 1.05;
            timeline
              .to(
                panels[index - 1],
                { autoAlpha: 0, y: -45, duration: 0.3 },
                at,
              )
              .fromTo(
                panels[index],
                { autoAlpha: 0, y: 55 },
                { autoAlpha: 1, y: 0, duration: 0.45 },
                at + 0.2,
              )
              .addLabel(`chapter-${index}`, at + 0.92);
          }
          timeline
            .to(
              truck,
              {
                x: () => window.innerWidth * (mobile ? 0.03 : 0.19),
                scale: mobile ? 0.91 : 0.77,
                rotation: 0,
                duration: 0.8,
              },
              0.65,
            )
            .to(landscape, { xPercent: -5, scale: 1.06, duration: 0.8 }, 0.65)
            .to(
              "[data-scene-wordmark]",
              { autoAlpha: 0, y: -60, duration: 0.5 },
              0.65,
            )
            .to(
              truck,
              {
                x: () => window.innerWidth * (mobile ? -0.04 : -0.27),
                scale: mobile ? 0.87 : 0.68,
                duration: 0.85,
              },
              1.7,
            )
            .to(landscape, { xPercent: -12, scale: 1.12, duration: 0.85 }, 1.7)
            .to(
              truck,
              {
                x: () => window.innerWidth * (mobile ? 0.03 : 0.2),
                scale: mobile ? 0.92 : 0.8,
                duration: 0.85,
              },
              2.75,
            )
            .to(landscape, { xPercent: -20, scale: 1.04, duration: 0.85 }, 2.75)
            .to({}, { duration: 0.5 })
            .fromTo(
              "[data-scene-progress]",
              { scaleX: 0 },
              { scaleX: 1, ease: "none", duration: 4.1 },
              0,
            );
          return () => {
            animation.current = null;
            delete element.dataset.motion;
          };
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  function jumpToChapter(index: number) {
    const timeline = animation.current;
    if (!timeline?.scrollTrigger) return;
    const trigger = timeline.scrollTrigger;
    const time = timeline.labels[`chapter-${index}`] ?? 0;
    window.scrollTo({
      top:
        trigger.start +
        (time / timeline.duration()) * (trigger.end - trigger.start),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <section
      ref={root}
      id="top"
      className="rr-experience"
      aria-label="Shipment recovery story"
    >
      <span id="story" className="rr-story-anchor" />
      <div className="rr-atmosphere" aria-hidden="true" />
      <div
        className="rr-scene-landscape"
        data-scene-landscape
        aria-hidden="true"
      >
        <Image
          src="/images/port-scene.png"
          alt=""
          fill
          sizes="150vw"
          className="rr-landscape-image"
        />
      </div>
      <div className="rr-scene-wordmark" data-scene-wordmark aria-hidden="true">
        Reroute
      </div>
      <div className="rr-scene-truck" data-scene-truck aria-hidden="true">
        <Image
          src="/images/reroute-truck.png"
          alt=""
          width={1920}
          height={819}
          priority
          sizes="(max-width: 767px) 94vw, 72vw"
          className="rr-truck-image"
        />
      </div>

      <article className="rr-scene-panel rr-intro" data-scene-panel>
        <div className="rr-intro-copy">
          <p className="rr-eyebrow">
            <span />
            Shipment recovery, considered.
          </p>
          <h1>
            Plans change.
            <br />
            Find your way
            <br className="rr-mobile-break" /> forward.
          </h1>
          <a href="#workspace" className="rr-primary">
            Try a shipment <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        <p className="rr-intro-aside">
          A delayed delivery doesn’t have to become an expensive decision. See
          your options. Know the trade-offs. Choose the next move.
        </p>
      </article>

      <article className="rr-scene-panel rr-understand" data-scene-panel>
        <div className="rr-chapter-copy">
          <p className="rr-eyebrow">
            <span />
            01 / Understand the delay
          </p>
          <h2>
            A late arrival.
            <br />A cost worth knowing.
          </h2>
          <p>
            Start with the shipment, the deadline, and what each day of waiting
            really means.
          </p>
        </div>
        <div className="rr-delay-facts">
          <div>
            <span className="rr-fact-label">Cost of staying</span>
            <strong>{money(example.baselineCents)}</strong>
            <span className="rr-fact-note">expected late penalty</span>
          </div>
          <div className="rr-day-comparison">
            <span>
              Delivery deadline <b>Day {example.deadlineDays}</b>
            </span>
            <i style={{ width: "50%" }} />
            <span>
              Current arrival <b>Day {example.currentDays}</b>
            </span>
            <i className="rr-late-bar" />
          </div>
        </div>
      </article>

      <article className="rr-scene-panel rr-compare" data-scene-panel>
        <div className="rr-chapter-copy">
          <p className="rr-eyebrow">
            <span />
            02 / Weigh the alternatives
          </p>
          <h2>
            A different route.
            <br />A better outcome.
          </h2>
          <p>
            Compare delivery times and the full cost of changing course. Stay
            inside the booking budget.
          </p>
        </div>
        <div className="rr-route-options">
          <div className="rr-option-heading">
            <span>Sample alternatives</span>
            <span>Arrival / total cost</span>
          </div>
          {[example.chosen, example.alternate].map((quote, index) => (
            <div
              className={`rr-option ${index === 0 ? "rr-option-chosen" : ""}`}
              key={quote.mode}
            >
              <span className="rr-option-mode">
                <Route size={16} aria-hidden="true" />
                {quote.mode}
                {index === 0 && (
                  <span className="rr-option-tag">Lower total</span>
                )}
              </span>
              <span>
                {quote.etaDays} days <strong>{money(quote.totalCents)}</strong>
              </span>
            </div>
          ))}
        </div>
      </article>

      <article className="rr-scene-panel rr-decide" data-scene-panel>
        <div className="rr-chapter-copy">
          <p className="rr-eyebrow">
            <span />
            03 / Make the final call
          </p>
          <h2>
            One recommendation.
            <br />
            Your decision.
          </h2>
          <p>
            Review the exact route and price. Nothing gets booked until you
            approve it.
          </p>
          <a href="#workspace" className="rr-text-link">
            Explore the working demo{" "}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        <div className="rr-approval-sheet">
          <div className="rr-approval-label">
            <ShieldCheck size={17} aria-hidden="true" />
            Proposed reroute<span>Not booked</span>
          </div>
          <div className="rr-approval-price">
            <span>
              {example.chosen.carrier}
              <small>
                {example.chosen.mode} · arrives in {example.chosen.etaDays} days
              </small>
            </span>
            <strong>{money(example.chosen.bookingCostCents)}</strong>
          </div>
          <div className="rr-approval-bottom">
            <Check size={15} aria-hidden="true" />
            Within the {money(example.budgetCents)} booking budget
          </div>
        </div>
      </article>

      <div className="rr-scene-footer">
        <div className="rr-chapter-nav" aria-label="Story chapters">
          {chapters.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => jumpToChapter(index)}
              aria-current={chapter === index ? "step" : undefined}
            >
              <span>0{index + 1}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p className="rr-scene-disclaimer">
          Illustrative shipment · {example.origin} → {example.destination}
          <br />
          <span>Seeded data. All bookings are simulated.</span>
        </p>
        <span className="rr-scroll-cue" aria-hidden="true">
          Scroll to explore <ArrowDown size={15} />
        </span>
      </div>
      <div className="rr-progress-track" aria-hidden="true">
        <div data-scene-progress />
      </div>
    </section>
  );
}
