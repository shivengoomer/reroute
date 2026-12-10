"use client";

import * as React from "react";
import Image from "next/image";
import type { RouteProgressState } from "@/lib/useRouteProgress";

const WHEEL_POSITIONS = [
  { left: "11.1%", bottom: "9.2%", sizeDesktop: 26, sizeMobile: 13 },
  { left: "18.9%", bottom: "9.2%", sizeDesktop: 26, sizeMobile: 13 },
  { left: "26.7%", bottom: "9.2%", sizeDesktop: 26, sizeMobile: 13 },
  { left: "60.2%", bottom: "7.8%", sizeDesktop: 28, sizeMobile: 14 },
  { left: "83.5%", bottom: "5.5%", sizeDesktop: 28, sizeMobile: 14 },
] as const;

export function TruckLayer({ state }: { state: RouteProgressState }) {
  const [scrollY, setScrollY] = React.useState(0);

  React.useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setScrollY(window.scrollY);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const hasCoords = state.x > 0 || state.y > 0;
  const widthPx = state.isMobile ? 180 : 360;
  const heightPx = Math.round(widthPx * 0.426);
  const viewportX = state.x - widthPx / 2;
  // Anchor bottom of tires onto the road path
  const viewportY = state.y - scrollY - heightPx * 0.9;

  const isMoving = !state.reducedMotion && state.speed > 0.0008;
  const bounceY = isMoving ? Math.sin(state.progress * 140) * 1.4 : 0;
  const decelTilt = !state.reducedMotion && state.decelerating ? 1.5 : 0;
  const wheelAngle = state.progress * 360 * 16;
  const shadowScaleX = 1 + Math.min(0.22, state.speed * 1.6);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      <div
        style={{
          width: `${widthPx}px`,
          opacity: hasCoords ? 1 : 0,
          transform: `translate3d(${viewportX.toFixed(1)}px, ${(viewportY + bounceY).toFixed(1)}px, 0) rotate(${(state.angleDeg + decelTilt).toFixed(2)}deg)`,
          willChange: "transform, opacity",
        }}
        className="relative transition-opacity duration-300"
      >
        {/* Side-view truck (uses /images/reroute-truck.png placeholder until /public/truck.webp is supplied) */}
        <div className="relative w-full">
          <Image
            src="/images/reroute-truck.png"
            alt=""
            width={1920}
            height={819}
            priority
            sizes="(max-width: 767px) 180px, 360px"
            className="h-auto w-full select-none object-contain drop-shadow-[0_10px_14px_rgba(17,17,17,0.14)]"
          />

          {/* Precision-aligned rotating rim spokes over the 5 wheels */}
          {WHEEL_POSITIONS.map((pos, idx) => {
            const size = state.isMobile ? pos.sizeMobile : pos.sizeDesktop;
            return (
              <svg
                key={idx}
                viewBox="0 0 24 24"
                style={{
                  left: pos.left,
                  bottom: pos.bottom,
                  width: `${size}px`,
                  height: `${size}px`,
                  transform: `translate(-50%, 0) rotate(${wheelAngle.toFixed(1)}deg)`,
                }}
                className="absolute opacity-45"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="8.5"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle cx="12" cy="12" r="2.2" fill="#3AA6B9" />
              </svg>
            );
          })}
        </div>

        {/* Soft ground shadow ellipse scaling with speed */}
        <div
          style={{
            transform: `scaleX(${shadowScaleX.toFixed(3)})`,
          }}
          className="mx-auto -mt-2 h-2.5 w-[84%] rounded-full bg-black/18 blur-[6px]"
        />
      </div>
    </div>
  );
}
