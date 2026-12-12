import type { ShipmentInput } from "@/lib/saas-contracts";
import type { DecisionReport } from "@/lib/contracts";

type PracticeCase = {
  key: string;
  title: string;
  tip: string;
  expected: DecisionReport["decision"];
  chosenRouteId?: string;
  input: ShipmentInput;
};

export const practiceCases: readonly PracticeCase[] = [
  {
    key: "reroute",
    title: "Reroute when late fees outweigh the quote",
    tip: "Verify the day-5 deadline and check each quote. Compare what it costs to wait with the carrier price plus any late fees.",
    expected: "recommend_reroute",
    chosenRouteId: "AIR-D4",
    input: {
      reference: "PRACTICE-101",
      customerName: "Alder Medical Supplies",
      origin: "Rotterdam, Netherlands",
      destination: "Munich, Germany",
      currency: "USD",
      cargoValueCents: 4800000,
      deadlineDays: 5,
      currentEtaDays: 9,
      customerTier: "standard",
      penaltyPerDayCents: 150000,
      budgetCapCents: 450000,
      disruptionSummary: "A missed rail connection pushed a pallet of diagnostic consumables to day 9. The receiving warehouse can still accept an alternate carrier.",
      carrierNote: "Practice dispatch update: Day 9 is the revised warehouse ETA. The three alternate quotes include pickup and final delivery. All arrival days are counted from the original dispatch.",
      routes: [
        { id: "AIR-D4", carrier: "North Lane Air", mode: "air", priceCents: 380000, etaDays: 4 },
        { id: "ROAD-D6", carrier: "Aster Road Freight", mode: "road", priceCents: 240000, etaDays: 6 },
        { id: "RAIL-D7", carrier: "Transit Row Rail", mode: "rail", priceCents: 120000, etaDays: 7 },
      ],
    },
  },
  {
    key: "hold",
    title: "Keep the current route",
    tip: "Check whether the revised ETA still meets the promise. After comparing, use the case’s outcome checkpoint to record why the current route was kept.",
    expected: "hold",
    input: {
      reference: "PRACTICE-102",
      customerName: "Morrow Packaging",
      origin: "Chennai, India",
      destination: "Hyderabad, India",
      currency: "USD",
      cargoValueCents: 1850000,
      deadlineDays: 4,
      currentEtaDays: 3,
      customerTier: "standard",
      penaltyPerDayCents: 45000,
      budgetCapCents: 150000,
      disruptionSummary: "A replacement vehicle recovered a loading delay. Cartons are now expected on day 3, one day before the customer deadline.",
      carrierNote: "Practice dispatch update: Replacement pickup is confirmed. Day 3 includes unloading. An alternate truck or rail transfer is available at the quoted amount.",
      routes: [
        { id: "ROAD-D2", carrier: "Granite Highway", mode: "road", priceCents: 74000, etaDays: 2 },
        { id: "RAIL-D3", carrier: "Junction Cargo", mode: "rail", priceCents: 49000, etaDays: 3 },
      ],
    },
  },
  {
    key: "escalate",
    title: "Escalate when the quotes exceed the cap",
    tip: "Compare the carrier prices with the authorized booking budget. Record who should review the escalation and keep the quote details available for that handoff.",
    expected: "escalate",
    input: {
      reference: "PRACTICE-103",
      customerName: "Copperline Components",
      origin: "Mundra, India",
      destination: "Delhi NCR, India",
      currency: "USD",
      cargoValueCents: 7200000,
      deadlineDays: 4,
      currentEtaDays: 8,
      customerTier: "priority",
      penaltyPerDayCents: 100000,
      budgetCapCents: 190000,
      disruptionSummary: "A container gate closure delayed a production-parts shipment. Two replacement carriers provided all-in quotes, both above budget.",
      carrierNote: "Practice dispatch update: Day 8 is the confirmed current arrival. The budget cap is for booking spend. No extra funds are authorized.",
      routes: [
        { id: "ROAD-D4", carrier: "Quayside Road Freight", mode: "road", priceCents: 220000, etaDays: 4 },
        { id: "RAIL-D6", carrier: "Meridian Intermodal", mode: "rail", priceCents: 240000, etaDays: 6 },
      ],
    },
  },
  {
    key: "priority",
    title: "Compare equal totals for a priority customer",
    tip: "Compare the carrier price and late fee in separate columns. Check the arrival days when the totals are equal.",
    expected: "recommend_reroute",
    chosenRouteId: "ROAD-D3",
    input: {
      reference: "PRACTICE-104",
      customerName: "Fern & Finch Retail",
      origin: "JNPT, Mumbai, India",
      destination: "Bengaluru, India",
      currency: "USD",
      cargoValueCents: 3600000,
      deadlineDays: 4,
      currentEtaDays: 8,
      customerTier: "priority",
      penaltyPerDayCents: 50000,
      budgetCapCents: 210000,
      disruptionSummary: "A missed line-haul departure put a priority retail replenishment four days behind its service commitment.",
      carrierNote: "Practice dispatch update: The direct truck can reach the warehouse on day 3. Rail is cheaper upfront, with final delivery on day 5. Both include door delivery.",
      routes: [
        { id: "ROAD-D3", carrier: "Cedar Direct Freight", mode: "road", priceCents: 185000, etaDays: 3 },
        { id: "RAIL-D5", carrier: "Peninsula Rail Cargo", mode: "rail", priceCents: 135000, etaDays: 5 },
      ],
    },
  },
];

export function practiceCaseFor(id: string) {
  return practiceCases.find(({ key }) => id.startsWith(`practice-${key}-`));
}
