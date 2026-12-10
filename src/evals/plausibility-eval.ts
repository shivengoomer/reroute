import { evaluatePolicyWithPlausibility } from "@/lib/route-plausibility";

export interface PlausibilityEvalResult {
  id: string;
  title: string;
  chosenRouteId: string | null;
  flaggedRouteId: string | null;
  implausibleReason: string | null;
  pass: boolean;
}

export function runPlausibilityEval(): PlausibilityEvalResult {
  const result = evaluatePolicyWithPlausibility(
    {
      id: "implausible-road",
      title: "Implausible 0-day road quote excluded",
      description:
        "Road quote with 0d transit (< 8.7h Rotterdam->Munich drive) is flagged and excluded without deletion.",
      customerTier: "standard",
      deadlineDays: 5,
      currentEtaDays: 9,
      penaltyPerDayCents: 150000,
      budgetCapCents: 450000,
      routes: [
        {
          id: "ROAD-FAKE",
          carrier: "Teleport Road",
          mode: "road",
          priceCents: 120000,
          etaDays: 0,
        },
        {
          id: "AIR",
          carrier: "Northline Air",
          mode: "air",
          priceCents: 380000,
          etaDays: 4,
        },
      ],
    },
    8.7,
  );

  const flagged = result.options.find((o) => o.id === "ROAD-FAKE");
  const pass =
    result.decision === "recommend_reroute" &&
    result.chosenRouteId === "AIR" &&
    result.options.length === 2 &&
    flagged?.plausible === false &&
    Boolean(flagged?.implausibleReason?.includes("shorter than physical drive time"));

  return {
    id: "implausible-road",
    title: "Implausible 0-day road quote excluded",
    chosenRouteId: result.chosenRouteId ?? null,
    flaggedRouteId: flagged?.id ?? null,
    implausibleReason: flagged?.implausibleReason ?? null,
    pass,
  };
}
