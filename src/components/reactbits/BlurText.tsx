"use client";

import * as React from "react";
import { cn } from "@/frontend/utils";

interface BlurTextProps {
  text: string;
  className?: string;
  delayMs?: number;
}

export function BlurText({ text, className, delayMs = 45 }: BlurTextProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting || reduced) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const words = text.split(" ");

  return (
    <span ref={ref} className={cn("inline-flex flex-wrap gap-x-[0.26em]", className)}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block transition-all duration-500 ease-out"
          style={{
            transitionDelay: `${idx * delayMs}ms`,
            opacity: visible ? 1 : 0,
            filter: visible ? "blur(0px)" : "blur(8px)",
            transform: visible ? "translateY(0px)" : "translateY(10px)",
          }}
        >
          {word}
        </span>
      ))}
    </span>
  );
}
