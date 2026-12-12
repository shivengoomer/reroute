import { z } from "zod";
const text = z.string().max(2000);
export const intakeValuesSchema = z
  .object({
    reference: text,
    carrier: text.default(""),
    promisedDate: text.default(""),
    expectedArrival: text.default(""),
    totalLateFeeUsd: text.default(""),
    customerName: text,
    origin: text,
    destination: text,
    cargoValueUsd: text,
    deadlineDays: text,
    currentEtaDays: text,
    customerTier: text,
    penaltyPerDayUsd: text,
    budgetCapUsd: text,
    disruptionSummary: text,
    carrierNote: text,
    routes: z
      .array(
        z
          .object({
            id: text,
            carrier: text,
            mode: text,
            priceUsd: text,
            etaDays: text,
            arrivalDate: text.optional(),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();
const nullableText = text.nullable();
export const extractedCarrierSchema = z.object({
  reference: nullableText, carrier: nullableText,
  customerName: nullableText, origin: nullableText, destination: nullableText,
  promisedDate: nullableText, expectedArrival: nullableText,
  deadlineDays: nullableText, currentEtaDays: nullableText,
  lateFeePerDay: nullableText, totalLateFee: nullableText, bookingBudget: nullableText,
  cargoValueUsd: nullableText, customerTier: nullableText,
  disruptionSummary: nullableText, carrierNote: nullableText,
  quotes: z.array(z.object({
    id: nullableText, carrier: nullableText, mode: nullableText,
    priceUsd: nullableText, etaDays: nullableText, arrivalDate: nullableText,
  })).max(8).nullable(),
});
export type IntakeValues = z.infer<typeof intakeValuesSchema>;
export const intakeEvidenceSchema = z
  .object({ field: z.string().max(80), quote: z.string().max(1000) })
  .strict();
export const intakeIssueSchema = z.object({
  field: z.string(),
  message: z.string(),
});
export const intakeSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  sourceName: z.string(),
  sourceText: z.string(),
  extractor: z.enum(["labeled_text", "ai"]),
  values: intakeValuesSchema,
  evidence: z.array(intakeEvidenceSchema),
  issues: z.array(intakeIssueSchema),
  warnings: z.array(z.string()),
  status: z.enum(["needs_input", "ready", "confirming", "converted"]),
  shipmentId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  usage: z.object({
    inputTokens: z.number(),
    outputTokens: z.number(),
    durationMs: z.number(),
    model: z.string().nullable(),
  }),
});
export type Intake = z.infer<typeof intakeSchema>;
export const INTAKE_FIELDS = [
  { key: "reference", label: "Shipment reference" },
  { key: "carrier", label: "Current carrier (if supplied)" },
  { key: "promisedDate", label: "Promised date (YYYY-MM-DD, if supplied)" },
  { key: "expectedArrival", label: "Expected arrival date (YYYY-MM-DD, if supplied)" },
  { key: "customerName", label: "Customer name" },
  { key: "origin", label: "Origin" },
  { key: "destination", label: "Destination" },
  { key: "cargoValueUsd", label: "Cargo value (USD)" },
  { key: "deadlineDays", label: "Deadline (days from now)" },
  { key: "currentEtaDays", label: "Current ETA (days from now)" },
  { key: "customerTier", label: "Customer tier (standard or priority)" },
  { key: "penaltyPerDayUsd", label: "Late fee per day (USD)" },
  { key: "totalLateFeeUsd", label: "Total late fee or cap (USD, if supplied)" },
  { key: "budgetCapUsd", label: "Booking budget (USD)" },
  { key: "disruptionSummary", label: "Disruption summary" },
  { key: "carrierNote", label: "Carrier note (optional)" },
] as const;
export function blankIntakeValues(): IntakeValues {
  return {
    reference: "",
    carrier: "",
    promisedDate: "",
    expectedArrival: "",
    totalLateFeeUsd: "",
    customerName: "",
    origin: "",
    destination: "",
    cargoValueUsd: "",
    deadlineDays: "",
    currentEtaDays: "",
    customerTier: "",
    penaltyPerDayUsd: "",
    budgetCapUsd: "",
    disruptionSummary: "",
    carrierNote: "",
    routes: [],
  };
}
export const INTAKE_EXAMPLE = `Reference: REC-1001\nCustomer name: Example Retail\nOrigin: Rotterdam, NL\nDestination: Munich, DE\nCargo value USD: 48000\nDeadline days: 5\nCurrent ETA days: 9\nCustomer tier: standard\nPenalty per day USD: 1500\nBudget cap USD: 4500\nDisruption summary: Port congestion delayed the current carrier by four days.\nCarrier note: Revised ETA confirmed.\nRoute: AIR | Northline Air | air | 3800 | 4\nRoute: ROAD | Atlas Road | road | 2400 | 6\nRoute: RAIL | Continental Rail | rail | 1200 | 7`;

export const CARRIER_EMAIL_EXAMPLES = [
  { name: "Missed rail connection", text: "Subject: RTM-2048, missed transfer\nHi ops, Alder Medical’s standard $48,000 load from Rotterdam to Munich missed the connection. Promised day 5 from dispatch, Harbor Rail now says day 9. The late fee is $1,500/day and we can spend up to $4,500 USD. North Lane air (AIR-D4) $3,800 arriving day 4. Atlas road (ROAD-D6) $2,400 day 6. Continental rail (RAIL-D7) $1,200 day 7. Can you compare those?" },
  { name: "Arrival still on time", text: "Fwd: shipment HAM-2401\nRiver Freight expects Hamburg to Berlin cargo for Elm Retail on day 3 instead of day 2. Promise still day 4, all days from dispatch. Standard customer, cargo $8,000, booking budget $900 USD. Flat $500 only if late. West Road van quote VAN-2: $700, day 2. Please check before we spend." },
  { name: "No quote fits the budget", text: "RE: ANR-5060 stalled at terminal\nDockline reports Antwerp to Paris for Loom Stores, priority shipment worth $21,000. It was due day 4 and will now arrive day 8 from dispatch. Contract is $850/day late and purchasing only approved $1,000 USD. Express Air A-6 is $2,100 on day 3; Vale Road V-7 wants $1,500 for day 5. Need decision today." },
] as const;
