"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export function AmbientSound() {
  const track = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    function visibility() {
      if (document.hidden || !enabled) element?.pause();
      else void element?.play().catch(() => {});
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      element.pause();
    };
  }, [enabled]);

  async function toggle() {
    const element = track.current;
    if (!element || starting) return;
    if (enabled) {
      element.pause();
      setEnabled(false);
      return;
    }
    setStarting(true);
    try {
      element.volume = 0.16;
      await element.play();
      setError(false);
      setEnabled(true);
    } catch {
      setError(true);
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex max-w-[220px] flex-col items-end gap-2">
      <audio
        ref={track}
        src="/media/reroute/background-guitar.mp3"
        loop
        preload="none"
        aria-hidden="true"
        onError={() => {
          setError(true);
          setEnabled(false);
        }}
      />
      {error && (
        <p
          role="status"
          className="rounded-xl border border-[#e5ded2] bg-[#fffdf8] px-3 py-2 text-xs text-[#82735e]"
        >
          Sound is unavailable in this browser.
        </p>
      )}
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={starting}
        aria-pressed={enabled}
        aria-label={
          enabled
            ? "Turn background guitar music off"
            : "Turn quiet background guitar music on"
        }
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#ded6c7] bg-[#fffdf8]/95 px-4 text-[11px] font-medium text-[#756953] shadow-sm backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#006772] disabled:opacity-60"
      >
        {enabled ? (
          <Volume2 size={14} aria-hidden="true" />
        ) : (
          <VolumeX size={14} aria-hidden="true" />
        )}
        Sound {enabled ? "on" : "off"}
      </button>
    </div>
  );
}
