'use client';

// Adapted from React Bits Magnet, limited to a 4px pull and local pointer input.
// https://reactbits.dev/animations/magnet — see LICENSE.react-bits.md.
import { useRef, type ReactNode, type PointerEvent } from 'react';
import { useReducedMotion } from 'framer-motion';

export function Magnet({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  function move(event: PointerEvent<HTMLDivElement>) {
    if (reduce || event.pointerType === 'touch' || !inner.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.max(-4, Math.min(4, (event.clientX - box.left - box.width / 2) / 10));
    const y = Math.max(-4, Math.min(4, (event.clientY - box.top - box.height / 2) / 10));
    inner.current.style.transform = `translate(${x}px, ${y}px)`;
  }
  function reset() { if (inner.current) inner.current.style.transform = ''; }
  return (
    <div onPointerMove={move} onPointerLeave={reset} onBlur={reset} className="inline-flex">
      <div ref={inner} className="transition-transform duration-200 ease-out motion-reduce:transform-none motion-reduce:transition-none">{children}</div>
    </div>
  );
}
