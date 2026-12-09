import { Calculator, Cpu, LockKeyhole } from 'lucide-react';

const POLICY_STEPS = [
  {
    number: '1',
    title: 'Check the cost of waiting',
    description:
      'Compare the cost of staying with the cost of changing routes. If the current shipment still arrives on time, keep the plan.',
    topTint: 'bg-[#eeffff] border-b border-[#d6f5f7]',
    chipClass: 'bg-[#006772] text-white',
    formula: 'Booking + late penalty',
  },
  {
    number: '2',
    title: 'Work within the budget',
    description:
      'A lower late penalty does not make an unaffordable booking acceptable. Options outside the approved booking budget are excluded.',
    topTint: 'bg-[#fff7e0] border-b border-[#f5e3b0]',
    chipClass: 'bg-[#7a4200] text-white',
    formula: 'Budget checked before recommendation',
  },
  {
    number: '3',
    title: 'Approve before changing',
    description:
      'A recommendation is a proposal. Review its route and price, approve it, and then confirm the simulated booking.',
    topTint: 'bg-[#ffeeee] border-b border-[#f7d0d6]',
    chipClass: 'bg-[#8e0b29] text-white',
    formula: 'Your review → your approval → confirmation',
  },
] as const;

const SYSTEM_TILES = [
  {
    title: 'Clear, reproducible costs',
    body: 'Prices and penalties come from the scenario’s quotes and contract terms. Every total can be checked.',
    Icon: Calculator,
    tileBg: 'bg-[#eeffff] text-[#006772]',
  },
  {
    title: 'Visible progress',
    body: 'Follow each shipment and route check as it runs. Stop an analysis whenever you need to.',
    Icon: Cpu,
    tileBg: 'bg-[#fff7e0] text-[#7a4200]',
  },
  {
    title: 'Safe to try',
    body: 'All carrier data is seeded and every booking is simulated. No freight moves and no payment is taken.',
    Icon: LockKeyhole,
    tileBg: 'bg-[#ffeeee] text-[#8e0b29]',
  },
] as const;

export function PolicyBand() {
  return (
    <section id="policy" className="relative mx-auto max-w-[1408px] px-3 sm:px-4 py-8 sm:py-12">
      <div className="paper-band-frame px-5 py-12 sm:px-10 sm:py-16 lg:px-14">
        <div className="paper-band-fill" aria-hidden="true" />

        <div className="relative z-20 mx-auto max-w-[768px] text-center">
          <div className="mb-4 inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-[#00bbcb]" aria-hidden="true" />
            <span className="font-inter-label text-[14px] text-[#151515]">
              Rules you can understand
            </span>
          </div>
          <h2 className="font-sora text-[30px] sm:text-[38px] leading-[1.1] tracking-[-0.02em] text-[#151515]">
            A good decision has clear boundaries.
          </h2>
          <p className="mt-4 text-[16px] leading-[1.625] text-[#3a3b3c]">
            Explore six sample situations, from an urgent reroute to a shipment that is better
            left alone. Each shows the same costs, limits, and approval rules.
          </p>
        </div>

        {/* Dedicated open transit corridor across the Policy band */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative my-5 sm:my-7 h-[104px] sm:h-[132px] w-full"
        >
          <span className="absolute right-1 top-2 sm:right-3 sm:top-3 rounded-full border border-[#e5e5e5] bg-white/85 px-2.5 py-1 text-[11px] font-medium text-[#646567]">
            04 · Policy &amp; budget bounds
          </span>
          <div
            data-route-waypoint="policy-entry"
            className="absolute left-[22%] top-[22%] size-4 -translate-x-1/2 -translate-y-1/2"
          />
          <div
            data-route-waypoint="policy-exit"
            className="absolute right-[22%] bottom-[20%] size-4 translate-x-1/2 translate-y-1/2"
          />
        </div>

        {/* 3 Step cards (cyan / yellow / coral tinted tops) */}
        <div className="relative z-20 grid grid-cols-1 gap-6 md:grid-cols-3">
          {POLICY_STEPS.map((step) => (
            <article
              key={step.number}
              className="flex flex-col overflow-hidden rounded-[18px] border border-[#f0f0f0] bg-white"
            >
              <div className={`px-6 py-4 ${step.topTint}`}>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex size-6 items-center justify-center rounded-md text-[12px] font-semibold ${step.chipClass}`}
                  >
                    {step.number}
                  </span>
                  <code className="font-mono text-[11px] text-[#3a3b3c] truncate">
                    {step.formula}
                  </code>
                </div>
              </div>
              <div className="flex-1 p-6">
                <h3 className="font-sora text-[20px] leading-[1.4] text-[#151515]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-[1.625] text-[#3a3b3c]">
                  {step.description}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* 3 Icon tile highlights */}
        <div className="relative z-20 mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {SYSTEM_TILES.map((item) => {
            const Icon = item.Icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-4 rounded-[18px] border border-[#f0f0f0] bg-white/90 p-5"
              >
                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-[14px] ${item.tileBg} shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_16px_-8px_rgba(0,0,0,0.1)]`}
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </div>
                <div>
                  <h3 className="font-sora text-[16px] leading-[1.4] text-[#151515]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-[14px] leading-[1.55] text-[#646567]">{item.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
