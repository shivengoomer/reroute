import Image from 'next/image';

/**
 * Hero dimensional logistics schematic with a dedicated staging pad for the
 * single generated freight truck (`/images/reroute-truck.png`), which departs
 * from this bay on scroll under GSAP MotionPath + ScrollTrigger control.
 */
export function HeroRouteDiagram() {
  return (
    <div
      className="relative mx-auto w-full max-w-[1040px] rounded-[20px] border border-[#e5e5e5] bg-white p-4 sm:p-6 lg:p-8 shadow-[0_24px_64px_-32px_rgba(0,0,0,0.2)]"
      aria-label="Schematic showing delayed primary route compared against a bounded recovery corridor"
    >
      {/* Top schematic bar */}
      <div className="relative z-[3] mb-4 sm:mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f0f0] pb-3.5 sm:pb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-block size-2 rounded-full bg-[#00bbcb]" />
          <span className="font-inter-label text-[13px] text-[#151515]">
            Recovery lane schematic
          </span>
          <span className="rounded-md bg-[#f5f5f5] px-2 py-0.5 text-[12px] font-medium text-[#646567]">
            Illustrative flow
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[12px] font-medium text-[#646567]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full bg-[#f34a60]" />
            Delayed baseline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full bg-[#00bbcb]" />
            Alternate corridor
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full bg-[#eaa700]" />
            Approval gate
          </span>
        </div>
      </div>

      {/* Stage area: SVG blueprint + endpoints in background, spacious truck dock in center */}
      <div className="relative rounded-[14px] border border-[#f0f0f0] bg-[#fcfdfd] px-3 py-4 sm:px-6 sm:py-5">
        {/* Background SVG route map (no crude SVG truck) */}
        <svg
          viewBox="0 0 920 260"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[2] h-full w-full select-none rounded-[14px]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id="hero-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#f1f4f4" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="920" height="260" rx="14" fill="url(#hero-grid)" />

          {/* Delayed primary baseline path (coral dashed along lower arc) */}
          <path
            d="M 110 156 C 250 185, 345 232, 470 232 C 600 232, 680 198, 800 176"
            stroke="#f34a60"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            strokeOpacity="0.72"
          />

          {/* Alternate recovery lane highlight */}
          <path
            d="M 110 140 C 215 140, 265 112, 375 112 L 560 112 C 675 112, 725 136, 815 142"
            stroke="#00bbcb"
            strokeWidth="10"
            strokeOpacity="0.11"
            strokeLinecap="round"
          />
          <path
            d="M 110 140 C 215 140, 265 112, 375 112 L 560 112 C 675 112, 725 136, 815 142"
            stroke="#151515"
            strokeWidth="2"
            strokeDasharray="5 6"
            strokeOpacity="0.32"
            strokeLinecap="round"
          />
        </svg>

        {/* Endpoint cards row on top/sides, keeping center clear for the 380px truck */}
        <div className="relative z-[3] flex items-center justify-between gap-2 sm:gap-4">
          <div className="inline-flex items-center gap-2 rounded-[12px] border border-[#e5e5e5] bg-white/95 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
            <span className="size-2.5 shrink-0 rounded-full bg-[#00bbcb]" aria-hidden="true" />
            <div className="leading-tight">
              <div className="font-sora text-[11.5px] sm:text-[12.5px] text-[#151515]">
                Origin hub
              </div>
              <div className="hidden min-[460px]:block text-[11px] text-[#646567]">
                Disruption signal
              </div>
            </div>
          </div>

          <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#eaa700]/45 bg-[#fff7e0]/95 px-3 py-1.5 text-[11.5px] font-semibold text-[#7a4200]">
            <span className="size-2 rounded-full bg-[#eaa700]" aria-hidden="true" />
            Your approval comes first
          </div>

          <div className="inline-flex items-center gap-2 rounded-[12px] border border-[#e5e5e5] bg-white/95 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
            <span className="size-2.5 shrink-0 rounded-full bg-[#151515]" aria-hidden="true" />
            <div className="leading-tight">
              <div className="font-sora text-[11.5px] sm:text-[12.5px] text-[#151515]">
                Destination
              </div>
              <div className="hidden min-[460px]:block text-[11px] text-[#006772] font-medium">
                Within SLA + budget
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated open staging bay where the single generated truck begins its journey */}
        <div
          data-route-waypoint="hero-dock"
          className="relative flex h-[140px] sm:h-[188px] lg:h-[214px] w-full items-center justify-center"
        >
          <div
            data-route-truck
            aria-hidden="true"
            className="pointer-events-none relative z-[15] shrink-0 will-change-transform"
          >
            <div
              data-route-truck-flip
              className="relative w-[224px] sm:w-[300px] lg:w-[388px] aspect-[1920/819]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[7%] -bottom-[4%] h-[16%] rounded-full bg-[#151515]/16 blur-[8px]"
              />
              <Image
                src="/images/reroute-truck.png"
                alt=""
                width={1920}
                height={819}
                priority
                sizes="(max-width: 639px) 224px, (max-width: 1023px) 300px, 388px"
                className="relative h-full w-full select-none object-contain drop-shadow-[0_12px_20px_rgba(21,21,21,0.14)]"
              />
            </div>
          </div>
        </div>

        {/* Bottom baseline warning pill tucked cleanly under the truck bay */}
        <div className="relative z-[3] flex items-center justify-between gap-2 pt-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f34a60]/30 bg-[#ffeeee]/95 px-2.5 py-1 text-[11px] sm:text-[11.5px] font-semibold text-[#8e0b29]">
            <span className="size-1.5 rounded-full bg-[#f34a60]" aria-hidden="true" />
            Hold baseline · SLA risk
          </div>
          <span className="text-[11px] font-medium text-[#646567]">
            Scroll to follow the route
          </span>
        </div>
      </div>
    </div>
  );
}
