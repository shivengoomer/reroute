import { AlertTriangle, GitCompare, ShieldCheck } from 'lucide-react';

const STORY_BEATS = [
  {
    step: '01',
    title: 'Disruption hits the lane',
    eyebrow: 'Understand the delay',
    chapterLabel: '01 · Disruption',
    description:
      'A port backlog or customs hold changes the plan. See what happened, when the shipment is now expected, and what a late delivery could cost.',
    detail: 'Start with the facts. Keep outside instructions out of the decision.',
    accentDot: 'bg-[#00bbcb]',
    chipStyle: 'bg-[#eeffff] text-[#006772]',
    tileStyle: 'bg-[#eeffff] text-[#006772]',
    Icon: AlertTriangle,
    cardOrderClass: 'order-2 lg:order-1 lg:col-start-1 lg:row-start-1',
    pocketOrderClass: 'order-1 lg:order-2 lg:col-start-7 lg:row-start-1',
    pocketAlignClass: 'justify-end pr-[24%] lg:justify-center lg:pr-0',
    labelAlignClass: 'left-2 sm:left-4 lg:left-6',
    waypointId: 'story-1',
  },
  {
    step: '02',
    title: 'Find a better way through',
    eyebrow: 'Compare the trade-offs',
    chapterLabel: '02 · Trade-offs',
    description:
      'Compare air, rail, and road alternatives alongside staying on the current route. See the booking charge, arrival time, and late penalty for each option.',
    detail: 'The lowest quote is not always the lowest total cost.',
    accentDot: 'bg-[#eaa700]',
    chipStyle: 'bg-[#fff7e0] text-[#7a4200]',
    tileStyle: 'bg-[#fff7e0] text-[#7a4200]',
    Icon: GitCompare,
    cardOrderClass: 'order-4 lg:order-4 lg:col-start-7 lg:row-start-2',
    pocketOrderClass: 'order-3 lg:order-3 lg:col-start-1 lg:row-start-2',
    pocketAlignClass: 'justify-start pl-[24%] lg:justify-center lg:pl-0',
    labelAlignClass: 'right-2 sm:right-4 lg:right-6',
    waypointId: 'story-2',
  },
  {
    step: '03',
    title: 'Human approval before booking',
    eyebrow: 'The final call is yours',
    chapterLabel: '03 · Approval gate',
    description:
      'Review the recommendation and the exact price before confirming a change. If nothing fits the budget, Reroute asks for a manager’s decision instead.',
    detail: 'No change without approval. Every demo booking is simulated.',
    accentDot: 'bg-[#f34a60]',
    chipStyle: 'bg-[#ffeeee] text-[#8e0b29]',
    tileStyle: 'bg-[#ffeeee] text-[#8e0b29]',
    Icon: ShieldCheck,
    cardOrderClass: 'order-6 lg:order-5 lg:col-start-1 lg:row-start-3',
    pocketOrderClass: 'order-5 lg:order-6 lg:col-start-7 lg:row-start-3',
    pocketAlignClass: 'justify-end pr-[24%] lg:justify-center lg:pr-0',
    labelAlignClass: 'left-2 sm:left-4 lg:left-6',
    waypointId: 'story-3',
  },
] as const;

export function ScrollRouteStory() {
  return (
    <section
      id="story"
      className="relative mx-auto max-w-[1376px] px-4 pt-6 pb-16 sm:pt-10 sm:pb-24 lg:pt-12 lg:pb-28"
    >
      {/* Transition pocket as truck exits the Hero band toward Story */}
      <div
        aria-hidden="true"
        className="pointer-events-none mb-6 flex h-[72px] sm:h-[96px] items-center justify-end pr-[20%] lg:pr-[16%]"
      >
        <div data-route-waypoint="hero-exit" className="size-4" />
      </div>

      {/* Centered section intro (opaque backdrop prevents accidental line overlap) */}
      <div className="relative z-20 mx-auto max-w-[768px] rounded-[20px] bg-white/95 px-2 py-3 text-center">
        <div className="mb-4 inline-flex items-center gap-2">
          <span className="size-2 rounded-full bg-[#eaa700]" aria-hidden="true" />
          <span className="font-inter-label text-[14px] text-[#151515]">
            A way forward, step by step
          </span>
        </div>
        <h2 className="font-sora text-[30px] sm:text-[38px] lg:text-[48px] leading-[1.1] tracking-[-0.02em] text-[#151515]">
          From a missed connection to a considered decision.
        </h2>
        <p className="mt-4 text-[16px] sm:text-[18px] leading-[1.625] text-[#646567]">
          Understand the delay. Compare the alternatives. Choose the next move with the
          costs and consequences in view.
        </p>
      </div>

      {/* Alternating story cards + spacious route pockets on both desktop and mobile */}
      <div className="relative mt-8 lg:mt-16 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-y-16 lg:gap-x-10 items-center">
        {STORY_BEATS.map((beat) => {
          const Icon = beat.Icon;

          return (
            <div key={beat.step} className="contents">
              {/* Open route pocket beside card on desktop, above card on mobile */}
              <div
                aria-hidden="true"
                className={`${beat.pocketOrderClass} pointer-events-none relative flex h-[92px] sm:h-[112px] lg:h-[220px] lg:col-span-6 items-center ${beat.pocketAlignClass}`}
              >
                <span
                  className={`absolute top-1/2 -translate-y-1/2 ${beat.labelAlignClass} rounded-full border border-[#f0f0f0] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#646567]`}
                >
                  {beat.chapterLabel}
                </span>
                <div data-route-waypoint={beat.waypointId} className="size-4" />
              </div>

              {/* Story card */}
              <article
                className={`${beat.cardOrderClass} relative z-20 lg:col-span-6 rounded-[18px] border border-[#f0f0f0] bg-white p-6 sm:p-8`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-6 items-center rounded-md px-2 text-[12px] font-semibold ${beat.chipStyle}`}
                    >
                      Step {beat.step}
                    </span>
                    <span className="text-[13px] font-semibold text-[#646567]">
                      {beat.eyebrow}
                    </span>
                  </div>
                  <div
                    className={`flex size-12 shrink-0 items-center justify-center rounded-[14px] ${beat.tileStyle} shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_16px_-8px_rgba(0,0,0,0.1)]`}
                    aria-hidden="true"
                  >
                    <Icon className="size-4" />
                  </div>
                </div>

                <h3 className="mt-5 font-sora text-[22px] sm:text-[24px] leading-[1.33] text-[#151515]">
                  {beat.title}
                </h3>

                <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.625] text-[#3a3b3c]">
                  {beat.description}
                </p>

                <div className="mt-5 flex items-center gap-2 border-t border-[#f0f0f0] pt-4 text-[13px] font-medium text-[#646567]">
                  <span
                    className={`size-2 rounded-full ${beat.accentDot}`}
                    aria-hidden="true"
                  />
                  <span>{beat.detail}</span>
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
