import { HeaderNav } from "@/components/landing/HeaderNav";
import { ShipmentExperience } from "@/components/landing/ShipmentExperience";
import { Workspace } from "@/components/workspace/Workspace";
import { FaqSection } from "@/components/landing/FaqSection";
import { ClosingAndFooter } from "@/components/landing/ClosingAndFooter";
import { getScenario } from "@/data/scenarios";
import { compare } from "@/lib/policy";

export default function HomePage() {
  const scenario = getScenario("express");
  const result = compare(scenario);
  const chosen = result.chosen;
  const alternate = result.options.find(
    (route) => route.routeId === "air-express",
  );
  if (!chosen || !alternate) throw new Error("Landing example is incomplete.");
  return (
    <>
      <HeaderNav />
      <main>
        <ShipmentExperience
          example={{
            origin: "Rotterdam",
            destination: "Munich",
            currentDays: scenario.shipment.currentEtaDays,
            deadlineDays: scenario.shipment.deadlineDay,
            baselineCents: result.baseline.totalCents,
            savingsCents: result.baseline.totalCents - chosen.totalCents,
            budgetCents: result.budgetCapCents,
            chosen,
            alternate,
          }}
        />
        <section
          id="policy"
          className="mx-auto max-w-[1280px] px-6 py-20 sm:px-12 sm:py-28"
        >
          <div className="grid gap-10 border-b border-[#e5e5e5] pb-16 md:grid-cols-[1.2fr_1fr] md:gap-24">
            <h2 className="font-sora text-[32px] leading-[1.15] tracking-[-.03em] text-[#151515] sm:text-[44px]">
              Good decisions.
              <br />
              Clear boundaries.
            </h2>
            <div className="space-y-6 text-[15px] leading-[1.65] text-[#646567]">
              <p>
                <strong className="font-medium text-[#151515]">
                  Compare the whole cost.
                </strong>{" "}
                Booking charges and expected late penalties are checked against
                staying on the current route.
              </p>
              <p>
                <strong className="font-medium text-[#151515]">
                  Respect the budget.
                </strong>{" "}
                If nothing fits, escalate for a manager’s decision. If the
                shipment is already on time, keep the plan.
              </p>
              <p>
                <strong className="font-medium text-[#151515]">
                  Keep you in control.
                </strong>{" "}
                Review the exact quote before approving a simulated booking.
              </p>
            </div>
          </div>
        </section>
        <Workspace />
        <FaqSection />
        <ClosingAndFooter />
      </main>
    </>
  );
}
