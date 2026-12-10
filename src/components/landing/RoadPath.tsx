"use client";

import * as React from "react";
import { sampleRoutePath, type PathSample } from "@/lib/useRouteProgress";

interface RoadPathProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  progress: number;
  samplesRef: React.MutableRefObject<PathSample[]>;
  onSamplesReady?: () => void;
}

type AnchorMap = Record<string, { x: number; y: number }>;

function readAnchors(container: HTMLDivElement): AnchorMap {
  const cRect = container.getBoundingClientRect();
  const anchors: AnchorMap = {};
  const els = container.querySelectorAll<HTMLElement>("[data-road-anchor]");
  els.forEach((el) => {
    const key = el.dataset.roadAnchor;
    if (!key) return;
    const r = el.getBoundingClientRect();
    anchors[key] = {
      x: r.left - cRect.left + r.width / 2,
      y: r.top - cRect.top + r.height / 2,
    };
  });
  return anchors;
}

function buildCurveFromAnchors(
  w: number,
  h: number,
  anchors: AnchorMap,
): string {
  const mobile = w < 768;
  if (mobile) {
    const x = 44;
    const topY = anchors.delay?.y ?? 220;
    const endY = anchors.proof?.y ?? Math.max(500, h - 140);
    return `M ${x} ${topY} L ${x} ${endY}`;
  }

  const p0 = anchors.delay ?? { x: w * 0.7, y: 560 };
  const p1 = anchors.investigation ?? { x: w * 0.3, y: h * 0.32 };
  const p2 = anchors.decision ?? { x: w * 0.72, y: h * 0.54 };
  const p3 = anchors.gate ?? { x: w * 0.3, y: h * 0.74 };
  const p4 = anchors.proof ?? { x: w * 0.72, y: Math.max(h - 220, 1400) };

  // Smooth S-curve connecting each section's dedicated open road bay,
  // with an explicit outward detour curve around the Quarantined card in Investigation
  const detourX = Math.max(180, p1.x - 110);
  const detourY = (p1.y + p2.y) / 2;

  return [
    `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`,
    `C ${p0.x.toFixed(1)} ${(p0.y + 130).toFixed(1)}, ${p1.x.toFixed(1)} ${(p1.y - 130).toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `C ${detourX.toFixed(1)} ${(p1.y + 90).toFixed(1)}, ${detourX.toFixed(1)} ${(detourY - 40).toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `C ${p2.x.toFixed(1)} ${(p2.y + 130).toFixed(1)}, ${p3.x.toFixed(1)} ${(p3.y - 130).toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `C ${p3.x.toFixed(1)} ${(p3.y + 130).toFixed(1)}, ${((p3.x + p4.x) / 2).toFixed(1)} ${(p4.y - 110).toFixed(1)}, ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
  ].join(" ");
}

export function RoadPath({
  containerRef,
  progress,
  samplesRef,
  onSamplesReady,
}: RoadPathProps) {
  const pathRef = React.useRef<SVGPathElement>(null);
  const [dims, setDims] = React.useState({ width: 1200, height: 3200 });
  const [d, setD] = React.useState("M 840 520 L 840 2400");
  const [pathLength, setPathLength] = React.useState(2400);

  const measure = React.useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(1200, Math.round(el.scrollHeight));
    const anchors = readAnchors(el);
    const nextD = buildCurveFromAnchors(w, h, anchors);

    setDims({ width: w, height: h });
    setD(nextD);

    requestAnimationFrame(() => {
      if (!pathRef.current) return;
      const total = pathRef.current.getTotalLength();
      setPathLength(total);
      samplesRef.current = sampleRoutePath(pathRef.current, 600);
      onSamplesReady?.();
    });
  }, [containerRef, samplesRef, onSamplesReady]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    measure();

    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    window.addEventListener("load", measure);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }

    return () => {
      ro.disconnect();
      window.removeEventListener("load", measure);
    };
  }, [containerRef, measure]);

  const dashOffset = Math.max(0, pathLength * (1 - progress));

  return (
    <svg
      aria-hidden="true"
      width={dims.width}
      height={dims.height}
      viewBox={`0 0 ${dims.width} ${dims.height}`}
      className="pointer-events-none absolute inset-0 z-[5] overflow-visible"
    >
      <defs>
        <linearGradient id="reroute-road-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E5484D" />
          <stop offset="30%" stopColor="#E5A93C" />
          <stop offset="62%" stopColor="#3AA6B9" />
          <stop offset="100%" stopColor="#3AA6B9" />
        </linearGradient>
      </defs>

      {/* Subtle asphalt shoulder */}
      <path
        d={d}
        fill="none"
        stroke="rgba(17, 17, 17, 0.055)"
        strokeWidth={dims.width < 768 ? 14 : 24}
        strokeLinecap="round"
      />

      {/* Road ahead (dashed) */}
      <path
        d={d}
        fill="none"
        stroke="#C9C5BD"
        strokeWidth={dims.width < 768 ? 2 : 2.5}
        strokeDasharray="10 10"
        strokeLinecap="round"
      />

      {/* Road already travelled (red at port -> amber -> teal at Munich) */}
      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke="url(#reroute-road-grad)"
        strokeWidth={dims.width < 768 ? 3.5 : 5}
        strokeLinecap="round"
        strokeDasharray={pathLength}
        strokeDashoffset={dashOffset}
      />
    </svg>
  );
}
