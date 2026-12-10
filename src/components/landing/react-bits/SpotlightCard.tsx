'use client';

// Adapted from React Bits SpotlightCard for Reroute's light surfaces.
// https://reactbits.dev/components/spotlight-card — see LICENSE.react-bits.md.
import { useRef, type ReactNode, type PointerEvent } from 'react';
import { useReducedMotion } from 'framer-motion';

export function SpotlightCard({ children, className = '', color = 'rgba(0, 187, 203, .09)' }: {
  children: ReactNode;
  className?: string;
  color?: string;
}) {
  const light = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  function track(event: PointerEvent<HTMLDivElement>) {
    if (reduce || event.pointerType === 'touch' || !light.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    light.current.style.background = `radial-gradient(300px circle at ${event.clientX - box.left}px ${event.clientY - box.top}px, ${color}, transparent 80%)`;
  }
  return (
    <div onPointerMove={track} className={`group/spotlight relative isolate overflow-hidden rounded-[24px] border border-[#e9e5df] bg-white ${className}`}>
      <div ref={light} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100 motion-reduce:hidden" />
      {children}
    </div>
  );
}
