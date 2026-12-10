"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./scroll-truck-track.css";

gsap.registerPlugin(ScrollTrigger);

export function ScrollTruckTrack() {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion) return;

    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");

    if (supportsScrollTimeline) return;

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        el.style.setProperty("--rr-truck-progress", self.progress.toFixed(4));
      },
    });

    return () => {
      trigger.kill();
    };
  }, []);

  return (
    <div
      ref={trackRef}
      className="rr-scroll-track"
      aria-hidden="true"
    >
      <div className="rr-scroll-road" />
      <div className="rr-scroll-truck-mover">
        <svg
          className="rr-scroll-truck-svg"
          viewBox="0 0 44 26"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="2"
            y="4"
            width="25"
            height="15"
            rx="3"
            fill="#ffffff"
            stroke="#151515"
            strokeWidth="2"
          />
          <rect x="5" y="8" width="19" height="3.5" rx="1.5" fill="#00bbcb" />
          <path
            d="M27 8H35.5C37.2 8 38.6 9.1 39.2 10.7L41 15.2C41.3 16 41.5 16.8 41.5 17.6V19H27V8Z"
            fill="#151515"
          />
          <path
            d="M30 10.2H35.2L37.4 14.5H30V10.2Z"
            fill="#01d7e4"
          />
          <circle cx="9.5" cy="20.5" r="3" fill="#151515" stroke="#ffffff" strokeWidth="1.2" />
          <circle cx="21" cy="20.5" r="3" fill="#151515" stroke="#ffffff" strokeWidth="1.2" />
          <circle cx="35.5" cy="20.5" r="3" fill="#151515" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      </div>
    </div>
  );
}

