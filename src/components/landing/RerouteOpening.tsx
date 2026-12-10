"use client";

import { useEffect, useRef, useState } from "react";
import "./opening.css";

export interface RerouteOpeningProps {
  /** Total duration (ms) for the 0% -> 100% counter animation. */
  durationMs?: number;
  /** Brief pause (ms) at 100% before fading out. */
  holdMs?: number;
  /** Fade-out transition duration (ms). */
  exitDurationMs?: number;
  /** Brand title displayed below the route emblem. */
  brandName?: string;
  /** Optional custom status label shown below the progress bar. */
  statusLabel?: string;
  /** Whether to display the numeric percentage counter. */
  showPercentage?: boolean;
  /** Whether to display the thin progress bar track. */
  showProgressBar?: boolean;
  /** Optional key to replay the opening sequence when changed. */
  replayKey?: string | number;
  /** Callback fired after the loader finishes exiting. */
  onComplete?: () => void;
  /** Optional additional className on the overlay container. */
  className?: string;
}

function getStageLabel(progress: number, customLabel?: string): string {
  if (customLabel) return customLabel;
  if (progress < 35) return "Syncing corridor telemetry";
  if (progress < 75) return "Verifying policy engine";
  if (progress < 100) return "Locking approval gate";
  return "Ready";
}

export function RerouteOpening({
  durationMs = 1150,
  holdMs = 180,
  exitDurationMs = 420,
  brandName = "Reroute",
  statusLabel,
  showPercentage = true,
  showProgressBar = true,
  replayKey,
  onComplete,
  className = "",
}: RerouteOpeningProps) {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<"loading" | "exiting" | "done">("loading");
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (prefersReducedMotion) {
        setProgress(100);
        setPhase("done");
        onCompleteRef.current?.();
        return;
      }

      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      // Smooth ease-out cubic so the counter decelerates cleanly into 100%
      const eased = 1 - Math.pow(1 - t, 3);
      const nextValue = Math.min(100, Math.round(eased * 100));
      setPhase("loading");
      setProgress(nextValue);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setProgress(100);
        holdTimer = setTimeout(() => {
          setPhase("exiting");
          exitTimer = setTimeout(() => {
            setPhase("done");
            onCompleteRef.current?.();
          }, exitDurationMs);
        }, holdMs);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (holdTimer) clearTimeout(holdTimer);
      if (exitTimer) clearTimeout(exitTimer);
    };
  }, [durationMs, holdMs, exitDurationMs, replayKey]);

  if (phase === "done") return null;

  return (
    <div
      className={`reroute-intro ${phase === "exiting" ? "is-exiting" : ""} ${className}`.trim()}
      style={{ transitionDuration: `${exitDurationMs}ms` }}
      aria-hidden="true"
    >
      <div className="reroute-intro-brand">
        <div className="grid size-14 place-items-center rounded-2xl bg-[#25231f] shadow-sm">
          <svg viewBox="0 0 32 32" className="size-8" fill="none">
            <path
              className="reroute-intro-route"
              pathLength="1"
              d="M6 23c7 0 6-13 13-13h6m-4-4 4 4-4 4"
              stroke="#aed2c6"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="6" cy="23" r="2" fill="#d2ad74" />
          </svg>
        </div>

        <span className="text-4xl font-semibold tracking-[-.055em] text-[#25231f]">
          {brandName}
        </span>

        {(showPercentage || showProgressBar) && (
          <div className="mt-1 flex flex-col items-center gap-2.5">
            {showPercentage && (
              <div className="flex items-baseline gap-0.5 font-mono text-2xl font-medium tabular-nums tracking-tight text-[#25231f]">
                <span>{progress}</span>
                <span className="text-sm text-[#8a8276]">%</span>
              </div>
            )}

            {showProgressBar && (
              <div className="h-1 w-48 overflow-hidden rounded-full bg-[#25231f]/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#d2ad74] via-[#7f978a] to-[#aed2c6] transition-[width] duration-75 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8a8276]">
              {getStageLabel(progress, statusLabel)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
