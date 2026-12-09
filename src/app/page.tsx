import { HeaderNav } from '@/components/landing/HeaderNav';
import { LandingRouteJourney } from '@/components/landing/LandingRouteJourney';
import { HeroSection } from '@/components/landing/HeroSection';
import { ScrollRouteStory } from '@/components/landing/ScrollRouteStory';
import { PolicyBand } from '@/components/landing/PolicyBand';
import { Workspace } from '@/components/workspace/Workspace';
import { FaqSection } from '@/components/landing/FaqSection';
import { ClosingAndFooter } from '@/components/landing/ClosingAndFooter';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#3a3b3c]">
      <HeaderNav />
      <main>
        <LandingRouteJourney>
          <HeroSection />
          <ScrollRouteStory />
          <PolicyBand />

          {/* Spacious route pocket entering the opaque operational workspace */}
          <div
            aria-hidden="true"
            className="pointer-events-none mx-auto flex h-[84px] sm:h-[108px] max-w-[1376px] items-center justify-end px-4 pr-[24%] lg:pr-[20%]"
          >
            <span className="mr-auto rounded-full border border-[#f0f0f0] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#646567]">
              05 · Live analysis below
            </span>
            <div data-route-waypoint="workspace-entry" className="size-4" />
          </div>

          <Workspace />

          {/* Spacious route pocket as the route re-emerges past the workspace */}
          <div
            aria-hidden="true"
            className="pointer-events-none mx-auto flex h-[84px] sm:h-[108px] max-w-[1376px] items-center justify-start px-4 pl-[24%] lg:pl-[16%]"
          >
            <div data-route-waypoint="workspace-exit" className="size-4" />
          </div>

          <FaqSection />
          <ClosingAndFooter />
        </LandingRouteJourney>
      </main>
    </div>
  );
}
