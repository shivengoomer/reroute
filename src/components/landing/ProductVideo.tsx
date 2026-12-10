'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';

const scenes = {
  'recovery-team': {
    title: 'Recovery team',
    description: 'Four small robots inspect a shipment, consider a route and wait at an approval gate.',
  },
  'route-options': {
    title: 'Route comparison',
    description: 'An amber robot studies a map beside miniature air, road and rail options.',
  },
  'approval-checkpoint': {
    title: 'Approval checkpoint',
    description: 'A coral robot offers an approval card while a shipment waits beside the gate.',
  },
};

type Scene = keyof typeof scenes;

export function ProductVideo({ scene, className = '', priority = false }: {
  scene: Scene;
  className?: string;
  priority?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(video, { amount: 0.25 });
  const reduceMotion = useReducedMotion();
  const captionId = useId();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const content = scenes[scene];
  const path = `/media/reroute/${scene}`;

  // Reduced motion uses the poster; decorative films have no visible controls.
  // Silent looping motion is limited to visible sections and pauses when hidden.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const allowed = !failed && inView && reduceMotion === false;
    function syncPlayback() {
      if (allowed && !document.hidden) {
        void element?.play().catch(() => { /* Keep the poster if the browser blocks decorative autoplay. */ });
      } else {
        element?.pause();
      }
    }
    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
      element.pause();
    };
  }, [failed, inView, reduceMotion]);

  return (
    <figure className={className}>
      <div className="relative aspect-video overflow-hidden rounded-[24px] border border-[#e3d8c4] bg-[#e7dcc4] sm:rounded-[28px]">
        <video
          ref={video}
          width={1280}
          height={720}
          muted
          loop
          autoPlay={inView && reduceMotion === false}
          playsInline
          preload={priority || inView ? 'metadata' : 'none'}
          poster={`${path}-poster.jpg`}
          aria-label={content.description}
          aria-describedby={captionId}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          style={{ animationPlayState: playing ? 'running' : 'paused' }}
          className={`absolute inset-0 h-full w-full object-contain ${scene === 'recovery-team' ? 'reroute-hero-film' : ''}`}
        >
          <source src={`${path}-mobile.mp4`} media="(max-width: 767px)" type="video/mp4" />
          <source src={`${path}.mp4`} type="video/mp4" />
          Your browser cannot play this video. {content.description}
        </video>
      </div>
      <figcaption id={captionId} className="mt-3 text-center text-[10px] leading-relaxed text-[#958977]">
        {failed ? <a href={`${path}.mp4`} className="underline underline-offset-4">Watch the {content.title.toLowerCase()} film</a> : 'Illustrative product film · no live shipment or booking'}
      </figcaption>
      {scene === 'recovery-team' && <style>{`
        .reroute-hero-film { animation: reroute-film-push 18s ease-in-out infinite alternate; }
        @keyframes reroute-film-push { from { transform: scale(1); } to { transform: scale(1.035); } }
        @media (prefers-reduced-motion: reduce) { .reroute-hero-film { animation: none !important; } }
      `}</style>}
    </figure>
  );
}
