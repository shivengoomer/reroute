"use client";

import * as React from "react";
import { ROUTE_STOPS, type StopRange } from "@/components/landing/content";

export type PathSample = {
  x: number;
  y: number;
  angleDeg: number;
};

export type RouteProgressState = {
  progress: number;
  rawProgress: number;
  x: number;
  y: number;
  angleDeg: number;
  speed: number;
  decelerating: boolean;
  activeStopIndex: number;
  activeStop: StopRange;
  reducedMotion: boolean;
  isMobile: boolean;
};

const GATE_STOP_PROGRESS = 0.72;

export function sampleRoutePath(
  pathEl: SVGPathElement,
  sampleCount = 600,
): PathSample[] {
  const total = pathEl.getTotalLength();
  if (total <= 0) return [{ x: 0, y: 0, angleDeg: 0 }];

  const samples: PathSample[] = [];
  const step = total / sampleCount;

  for (let i = 0; i <= sampleCount; i++) {
    const dist = Math.min(total, i * step);
    const pt = pathEl.getPointAtLength(dist);
    const prev = pathEl.getPointAtLength(Math.max(0, dist - 2));
    const next = pathEl.getPointAtLength(Math.min(total, dist + 2));
    const rad = Math.atan2(next.y - prev.y, next.x - prev.x);
    const rawDeg = (rad * 180) / Math.PI;
    // Clamp to +/-8 degrees so the side-view truck never looks broken
    const clampedDeg = Math.max(-8, Math.min(8, rawDeg * 0.25));
    samples.push({ x: pt.x, y: pt.y, angleDeg: clampedDeg });
  }
  return samples;
}

function interpolateSample(
  samples: PathSample[],
  t: number,
): PathSample {
  if (samples.length === 0) return { x: 0, y: 0, angleDeg: 0 };
  const clamped = Math.max(0, Math.min(1, t));
  const exactIdx = clamped * (samples.length - 1);
  const low = Math.floor(exactIdx);
  const high = Math.min(samples.length - 1, low + 1);
  const frac = exactIdx - low;
  const a = samples[low];
  const b = samples[high];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    angleDeg: a.angleDeg + (b.angleDeg - a.angleDeg) * frac,
  };
}

export function useRouteProgress(
  samplesRef: React.MutableRefObject<PathSample[]>,
  gateApproved: boolean,
  samplesVersion = 0,
): RouteProgressState {
  const [state, setState] = React.useState<RouteProgressState>({
    progress: 0,
    rawProgress: 0,
    x: 0,
    y: 0,
    angleDeg: 0,
    speed: 0,
    decelerating: false,
    activeStopIndex: 0,
    activeStop: ROUTE_STOPS[0],
    reducedMotion: false,
    isMobile: false,
  });

  const targetRef = React.useRef(0);
  const currentRef = React.useRef(0);
  const velocityRef = React.useRef(0);
  const prevSpeedRef = React.useRef(0);
  const gateApprovedRef = React.useRef(gateApproved);

  React.useEffect(() => {
    gateApprovedRef.current = gateApproved;
  }, [gateApproved]);

  React.useEffect(() => {
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMq = window.matchMedia("(max-width: 767px)");

    const readTarget = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const raw = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      // Soft-cap at Gate (0.72) with gentle resistance until operator approves
      const capped = gateApprovedRef.current
        ? raw
        : raw <= GATE_STOP_PROGRESS
          ? raw
          : GATE_STOP_PROGRESS + (raw - GATE_STOP_PROGRESS) * 0.08;
      targetRef.current = capped;
      return raw;
    };

    let rafId = 0;
    let lastTime = performance.now();

    // Spring parameters matching stiffness 120, damping 24
    const stiffness = 120;
    const damping = 24;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const raw = readTarget();
      const reduced = reducedMq.matches;
      const isMobile = mobileMq.matches;

      if (reduced) {
        const stopIdx = ROUTE_STOPS.findIndex(
          (s) => raw >= s.start && raw <= s.end,
        );
        const resolvedIdx = stopIdx === -1 ? ROUTE_STOPS.length - 1 : stopIdx;
        const snapT =
          (ROUTE_STOPS[resolvedIdx].start + ROUTE_STOPS[resolvedIdx].end) / 2;
        const pt = interpolateSample(samplesRef.current, snapT);
        setState({
          progress: snapT,
          rawProgress: raw,
          x: pt.x,
          y: pt.y,
          angleDeg: 0,
          speed: 0,
          decelerating: false,
          activeStopIndex: resolvedIdx,
          activeStop: ROUTE_STOPS[resolvedIdx],
          reducedMotion: true,
          isMobile,
        });
        return;
      }

      const force = (targetRef.current - currentRef.current) * stiffness;
      const accel = force - velocityRef.current * damping;
      velocityRef.current += accel * dt;
      currentRef.current += velocityRef.current * dt;

      const progress = Math.max(0, Math.min(1, currentRef.current));
      const speed = Math.abs(velocityRef.current);
      const decelerating = speed < prevSpeedRef.current && speed > 0.004;
      prevSpeedRef.current = speed;

      const pt = interpolateSample(samplesRef.current, progress);
      const stopIdx = ROUTE_STOPS.findIndex(
        (s) => progress >= s.start && progress <= s.end,
      );
      const resolvedIdx = stopIdx === -1 ? ROUTE_STOPS.length - 1 : stopIdx;

      setState({
        progress,
        rawProgress: raw,
        x: pt.x,
        y: pt.y,
        angleDeg: pt.angleDeg,
        speed,
        decelerating,
        activeStopIndex: resolvedIdx,
        activeStop: ROUTE_STOPS[resolvedIdx],
        reducedMotion: false,
        isMobile,
      });

      if (
        Math.abs(targetRef.current - currentRef.current) > 0.0002 ||
        Math.abs(velocityRef.current) > 0.0002
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const kick = () => {
      readTarget();
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    reducedMq.addEventListener("change", kick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      reducedMq.removeEventListener("change", kick);
    };
  }, [samplesRef, gateApproved, samplesVersion]);

  return state;
}
