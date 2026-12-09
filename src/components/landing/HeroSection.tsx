import { Check } from 'lucide-react';
import { HeroRouteDiagram } from './TruckIllustration';

const HERO_CHECKS = [
  {
    label: 'Know the full cost',
    colorClass: 'text-[#00bbcb]',
    bgClass: 'bg-[#eeffff]',
  },
  {
    label: 'Compare every route',
    colorClass: 'text-[#eaa700]',
    bgClass: 'bg-[#fff7e0]',
  },
  {
    label: 'You approve the change',
    colorClass: 'text-[#f34a60]',
    bgClass: 'bg-[#ffeeee]',
  },
] as const;

export function HeroSection() {
  return (
    <section id="top" className="relative z-[12] mx-auto max-w-[1408px] px-3 sm:px-4 pt-24 pb-6">
      <div className="paper-band-frame px-5 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20">
        <div className="paper-band-fill" aria-hidden="true" />
        <div className="relative z-20 mx-auto max-w-[820px] text-center">
          {/* Eyebrow */}
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#e5e5e5] bg-white/90 px-3.5 py-1.5">
            <span className="size-2 rounded-full bg-[#00bbcb]" aria-hidden="true" />
            <span className="font-inter-label text-[13px] text-[#151515]">
              Shipment recovery agent
            </span>
          </div>

          {/* Display H1 */}
          <h1 className="font-sora text-[34px] min-[425px]:text-[42px] sm:text-[52px] lg:text-[62px] leading-[1.06] tracking-[-0.02em] text-[#151515]">
            A late shipment. A clearer way forward.
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-5 max-w-[650px] text-[16px] sm:text-[18px] leading-[1.625] text-[#3a3b3c]">
            Compare delivery times, reroute costs, and late penalties in one place. Get a clear
            recommendation, review the trade-offs, and decide what happens next.
          </p>

          {/* 3-part check row (cyan / yellow / coral order) */}
          <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
            {HERO_CHECKS.map((item) => (
              <li key={item.label} className="inline-flex items-center gap-2">
                <span
                  className={`inline-flex size-5 items-center justify-center rounded-full ${item.bgClass}`}
                  aria-hidden="true"
                >
                  <Check className={`size-3.5 stroke-[2.5] ${item.colorClass}`} />
                </span>
                <span className="text-[15px] font-semibold text-[#151515]">{item.label}</span>
              </li>
            ))}
          </ul>

          {/* Hero CTA pills (58px high) */}
          <div className="mt-8 flex flex-col min-[576px]:flex-row items-center justify-center gap-3.5">
            <a
              href="#workspace"
              className="cta-primary-pill inline-flex h-[58px] w-full min-[576px]:w-auto items-center justify-center px-8 text-[17px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#151515]"
            >
              Open recovery workspace
            </a>
            <a
              href="#story"
              className="inline-flex h-[58px] w-full min-[576px]:w-auto items-center justify-center rounded-full border border-[#dbdbdb] bg-white/85 px-8 text-[17px] font-semibold text-[#151515] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#151515]"
            >
              Follow the route story
            </a>
          </div>
        </div>

        {/* Dimensional Hero Diagram & Initial Truck Staging */}
        <div className="relative mt-11 sm:mt-14">
          <HeroRouteDiagram />
        </div>
      </div>
    </section>
  );
}
