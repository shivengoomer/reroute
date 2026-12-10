'use client';

import dynamic from 'next/dynamic';
import { useReducedMotion } from 'framer-motion';

const LineSpiral = dynamic(() => import('./react-bits/LineSpiral'), { ssr: false });
const palette = ['#b8a17b', '#87a69d', '#c7a394'];

export function HeroBackdrop() {
  const reduceMotion = useReducedMotion();
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[620px] overflow-hidden sm:h-[790px]" style={{ maskImage: 'linear-gradient(to bottom, transparent, black 12%, black 65%, transparent)' }}>
      <div className="absolute inset-0 opacity-60" style={{ background: 'radial-gradient(ellipse at 50% 30%, #f2eadb, transparent 65%)' }} />
      <LineSpiral
        colors={palette}
        lightMode
        lines={6}
        layers={2}
        twist={0.55}
        speed={0.3}
        spin={0.045}
        thickness={0.65}
        warp={0.15}
        streaks={0.12}
        glow={0.08}
        brightness={0.75}
        fade={0.75}
        opacity={0.32}
        intro={false}
        mouseInteraction
        mouseStrength={0.35}
        clickBurst={false}
        paused={reduceMotion === true}
        dpr={1}
      />
    </div>
  );
}
