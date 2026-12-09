'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, useGSAP);

const WAYPOINT_IDS = [
  'hero-dock',
  'hero-exit',
  'story-1',
  'story-2',
  'story-3',
  'policy-entry',
  'policy-exit',
  'workspace-entry',
  'workspace-exit',
  'faq-pocket',
  'closing-dock',
] as const;

type WaypointId = (typeof WAYPOINT_IDS)[number];

interface MeasuredPoint {
  id: WaypointId;
  x: number;
  y: number;
}

interface JourneyMetrics {
  width: number;
  height: number;
  pathD: string;
  points: MeasuredPoint[];
}

const MILESTONE_STYLE: Partial<
  Record<WaypointId, { ring: string; fill: string }>
> = {
  'story-1': { ring: '#00bbcb', fill: '#eeffff' },
  'story-2': { ring: '#eaa700', fill: '#fff7e0' },
  'story-3': { ring: '#f34a60', fill: '#ffeeee' },
  'policy-entry': { ring: '#00bbcb', fill: '#eeffff' },
  'policy-exit': { ring: '#eaa700', fill: '#fff7e0' },
  'faq-pocket': { ring: '#00bbcb', fill: '#eeffff' },
  'closing-dock': { ring: '#151515', fill: '#ffffff' },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Builds a C1-smooth cubic Bezier path through measured waypoints with
 * strictly monotonic Y coordinates so the path never loops upward and
 * enters/exits the hero and closing bays horizontally.
 */
function buildMonotoneJourneyPath(rawPoints: MeasuredPoint[]): {
  pathD: string;
  points: MeasuredPoint[];
} {
  if (rawPoints.length < 2) {
    return { pathD: '', points: rawPoints };
  }

  const pts: MeasuredPoint[] = rawPoints.map((pt) => ({ ...pt }));
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i].y <= pts[i - 1].y + 24) {
      pts[i].y = pts[i - 1].y + 24;
    }
  }

  const tangents = pts.map((pt, i) => {
    if (i === 0) {
      return {
        tx: Math.min(200, Math.abs(pts[1].x - pt.x) * 0.9 + 96),
        ty: 0,
      };
    }
    if (i === pts.length - 1) {
      return {
        tx: Math.min(200, Math.abs(pt.x - pts[i - 1].x) * 0.9 + 96),
        ty: 0,
      };
    }
    const prev = pts[i - 1];
    const next = pts[i + 1];
    return {
      tx: (next.x - prev.x) * 0.34,
      ty: (next.y - prev.y) * 0.34,
    };
  });

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const dy = p2.y - p1.y;
    const t1 = tangents[i];
    const t2 = tangents[i + 1];

    const c1x = p1.x + t1.tx / 3;
    const c1y = p1.y + clamp(t1.ty / 3, 0, dy * 0.46);

    const c2x = p2.x - t2.tx / 3;
    const c2y = p2.y - clamp(t2.ty / 3, 0, dy * 0.46);

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  return { pathD: d, points: pts };
}

function measureJourney(container: HTMLElement): JourneyMetrics | null {
  const containerRect = container.getBoundingClientRect();
  if (containerRect.width <= 0 || containerRect.height <= 0) return null;

  const rawPoints: MeasuredPoint[] = [];
  for (const id of WAYPOINT_IDS) {
    const el = container.querySelector<HTMLElement>(`[data-route-waypoint="${id}"]`);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    rawPoints.push({
      id,
      x: rect.left - containerRect.left + rect.width / 2,
      y: rect.top - containerRect.top + rect.height / 2,
    });
  }

  if (rawPoints.length < 2) return null;

  const { pathD, points } = buildMonotoneJourneyPath(rawPoints);
  return {
    width: Math.round(containerRect.width),
    height: Math.round(containerRect.height),
    pathD,
    points,
  };
}

function metricsChangedSignificantly(
  prev: JourneyMetrics | null,
  next: JourneyMetrics | null,
): boolean {
  if (!prev || !next) return prev !== next;
  if (
    Math.abs(prev.width - next.width) >= 2 ||
    Math.abs(prev.height - next.height) >= 2 ||
    prev.points.length !== next.points.length
  ) {
    return true;
  }
  for (let i = 0; i < prev.points.length; i += 1) {
    if (
      Math.abs(prev.points[i].x - next.points[i].x) >= 2 ||
      Math.abs(prev.points[i].y - next.points[i].y) >= 2
    ) {
      return true;
    }
  }
  return false;
}

export function LandingRouteJourney({
  children,
}: {
  children: React.ReactNode;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const pathRef = React.useRef<SVGPathElement | null>(null);
  const progressPathRef = React.useRef<SVGPathElement | null>(null);

  const [metrics, setMetrics] = React.useState<JourneyMetrics | null>(null);
  const metricsRef = React.useRef<JourneyMetrics | null>(null);

  // Measure DOM waypoint positions initially and whenever layout/workspace/FAQ resizes.
  React.useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const measured = measureJourney(container);
      if (measured && metricsChangedSignificantly(metricsRef.current, measured)) {
        metricsRef.current = measured;
        setMetrics(measured);
      }
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();

    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(container);

    const workspaceEl = container.querySelector<HTMLElement>('#workspace');
    if (workspaceEl) observer.observe(workspaceEl);

    const faqEl = container.querySelector<HTMLElement>('#faq');
    if (faqEl) observer.observe(faqEl);

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(scheduleUpdate);
    }

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  useGSAP(
    () => {
      const container = containerRef.current;
      const pathEl = pathRef.current;
      const progressEl = progressPathRef.current;
      if (!container || !pathEl || !metrics || !metrics.pathD) return;

      const truckEl = container.querySelector<HTMLElement>('[data-route-truck]');
      const truckFlipEl = container.querySelector<HTMLElement>('[data-route-truck-flip]');
      if (!truckEl || !truckFlipEl) return;

      const heroPoint = metrics.points[0];
      const closingPoint = metrics.points[metrics.points.length - 1];
      const totalLength = pathEl.getTotalLength();
      if (!heroPoint || !closingPoint || totalLength <= 0) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
          desktopMotion: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
          tabletMotion:
            '(min-width: 640px) and (max-width: 1023px) and (prefers-reduced-motion: no-preference)',
          mobileMotion: '(max-width: 639px) and (prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const conditions = context.conditions;

          if (conditions?.reduceMotion) {
            gsap.set(truckEl, { x: 0, y: 0, scale: 1, rotation: 0 });
            gsap.set(truckFlipEl, { scaleX: 1 });
            if (progressEl) {
              gsap.set(progressEl, {
                strokeDasharray: totalLength,
                strokeDashoffset: totalLength,
              });
            }
            return;
          }

          const cruiseScale = conditions?.desktopMotion
            ? 0.54
            : conditions?.tabletMotion
              ? 0.52
              : 0.48;
          const arrivalScale = conditions?.desktopMotion
            ? 0.68
            : conditions?.tabletMotion
              ? 0.64
              : 0.62;

          // Build a monotonic Y -> normalized path progress lookup table via GSAP MotionPathPlugin
          const rawPath = MotionPathPlugin.getRawPath(pathEl);
          MotionPathPlugin.cacheRawPathMeasurements(rawPath);

          const SAMPLE_COUNT = 360;
          const samples: { t: number; y: number }[] = [];
          for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
            const t = i / SAMPLE_COUNT;
            const pos = MotionPathPlugin.getPositionOnPath(rawPath, t, false) as {
              x: number;
              y: number;
            };
            const monotonicY =
              i === 0 ? pos.y : Math.max(samples[i - 1].y + 0.01, pos.y);
            samples.push({ t, y: monotonicY });
          }

          const lookupTForY = (targetY: number): number => {
            if (targetY <= samples[0].y) return 0;
            const last = samples[samples.length - 1];
            if (targetY >= last.y) return 1;

            let lo = 0;
            let hi = samples.length - 1;
            while (lo + 1 < hi) {
              const mid = (lo + hi) >> 1;
              if (samples[mid].y <= targetY) {
                lo = mid;
              } else {
                hi = mid;
              }
            }
            const s0 = samples[lo];
            const s1 = samples[hi];
            const span = Math.max(0.001, s1.y - s0.y);
            const frac = clamp((targetY - s0.y) / span, 0, 1);
            return lerp(s0.t, s1.t, frac);
          };

          if (progressEl) {
            gsap.set(progressEl, {
              strokeDasharray: totalLength,
              strokeDashoffset: totalLength,
            });
          }

          let currentFacing = 1;
          const proxy = { progress: 0 };

          const applyPose = (p: number, immediate = false) => {
            const targetY = lerp(heroPoint.y, closingPoint.y, clamp(p, 0, 1));
            const pathT = lookupTForY(targetY);
            const pos = MotionPathPlugin.getPositionOnPath(rawPath, pathT, true) as {
              x: number;
              y: number;
              angle: number;
            };

            const rad = (pos.angle * Math.PI) / 180;
            const vx = Math.cos(rad);
            const vy = Math.sin(rad);

            // Smooth scale: full size in hero -> compact cruise -> confident arrival
            let scale = cruiseScale;
            if (pathT < 0.09) {
              const k = gsap.parseEase('power2.out')(pathT / 0.09);
              scale = lerp(1, cruiseScale, k);
            } else if (pathT > 0.88) {
              const k = gsap.parseEase('power2.inOut')((pathT - 0.88) / 0.12);
              scale = lerp(cruiseScale, arrivalScale, k);
            }

            // Bounded vehicle pitch along the curve; never spins vertically or upside down
            const tiltDeg =
              pathT <= 0.015 || pathT >= 0.975
                ? 0
                : clamp(vx * vy * 12, -7, 7);

            // Face direction of horizontal travel with deadband so curves turn naturally
            let nextFacing = currentFacing;
            if (pathT <= 0.03 || pathT >= 0.95) {
              nextFacing = 1;
            } else if (vx > 0.14) {
              nextFacing = 1;
            } else if (vx < -0.14) {
              nextFacing = -1;
            }

            if (nextFacing !== currentFacing) {
              currentFacing = nextFacing;
              if (immediate) {
                gsap.set(truckFlipEl, { scaleX: nextFacing });
              } else {
                gsap.to(truckFlipEl, {
                  scaleX: nextFacing,
                  duration: 0.22,
                  ease: 'power2.inOut',
                  overwrite: 'auto',
                });
              }
            }

            gsap.set(truckEl, {
              x: pos.x - heroPoint.x,
              y: pos.y - heroPoint.y,
              scale,
              rotation: tiltDeg,
            });

            if (progressEl) {
              gsap.set(progressEl, {
                strokeDashoffset: totalLength * (1 - pathT),
              });
            }
          };

          // Start when the hero truck reaches a comfortable viewport lane.
          // Moving through document Y at the same rate as scroll keeps the truck
          // visible instead of sliding below the fold during early sections.
          const scrollBounds = () => {
            const viewportLane = window.innerHeight * 0.58;
            const containerTop = container.getBoundingClientRect().top + window.scrollY;
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const start = Math.max(0, containerTop + heroPoint.y - viewportLane);
            const end = Math.max(start + 1, Math.min(maxScroll, containerTop + closingPoint.y - viewportLane));
            return { start, end };
          };

          const bounds = scrollBounds();
          proxy.progress = clamp((window.scrollY - bounds.start) / (bounds.end - bounds.start), 0, 1);
          applyPose(proxy.progress, true);

          gsap.to(proxy, {
            progress: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: container,
              start: () => scrollBounds().start,
              end: () => scrollBounds().end,
              scrub: 0.45,
              invalidateOnRefresh: true,
            },
            onUpdate: () => {
              applyPose(proxy.progress);
            },
          });
        },
      );

      // Refresh ScrollTrigger after metrics update without losing user scroll position
      ScrollTrigger.refresh();

      return () => {
        gsap.killTweensOf([truckEl, truckFlipEl]);
        mm.revert();
      };
    },
    { scope: containerRef, dependencies: [metrics], revertOnUpdate: true },
  );

  return (
    <div ref={containerRef} className="relative overflow-x-clip">
      {/* Full-page decorative SVG route guide and milestone markers */}
      {metrics && metrics.pathD && (
        <svg
          width={metrics.width}
          height={metrics.height}
          viewBox={`0 0 ${metrics.width} ${metrics.height}`}
          className="pointer-events-none absolute inset-0 z-[8] h-full w-full select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Soft recessed road casing */}
          <path
            d={metrics.pathD}
            stroke="#f0f0f0"
            strokeWidth="16"
            strokeLinecap="round"
            strokeOpacity="0.82"
          />
          {/* Subtle dashed route line */}
          <path
            ref={pathRef}
            d={metrics.pathD}
            stroke="#d4d7d7"
            strokeWidth="2.2"
            strokeDasharray="6 7"
            strokeLinecap="round"
          />
          {/* Scroll-driven active progress trace */}
          <path
            ref={progressPathRef}
            d={metrics.pathD}
            stroke="#151515"
            strokeOpacity="0.48"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Subtle milestone station dots */}
          {metrics.points.map((pt) => {
            const style = MILESTONE_STYLE[pt.id];
            if (!style) return null;
            return (
              <g key={pt.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="9"
                  fill={style.fill}
                  stroke={style.ring}
                  strokeWidth="2"
                />
                <circle cx={pt.x} cy={pt.y} r="3.5" fill={style.ring} />
              </g>
            );
          })}
        </svg>
      )}

      {children}
    </div>
  );
}
