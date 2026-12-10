import { z } from "zod";
const text = z.string().max(2000);
export const intakeValuesSchema = z
  .object({
    reference: text,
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
          })
          .strict(),
      )
      .max(8),
  })
  .strict();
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
  { key: "customerName", label: "Customer name" },
  { key: "origin", label: "Origin" },
  { key: "destination", label: "Destination" },
  { key: "cargoValueUsd", label: "Cargo value (USD)" },
  { key: "deadlineDays", label: "Deadline (days from now)" },
  { key: "currentEtaDays", label: "Current ETA (days from now)" },
  { key: "customerTier", label: "Customer tier (standard or priority)" },
  { key: "penaltyPerDayUsd", label: "Penalty per day (USD)" },
  { key: "budgetCapUsd", label: "Booking budget (USD)" },
  { key: "disruptionSummary", label: "Disruption summary" },
  { key: "carrierNote", label: "Carrier note (optional)" },
] as const;
export function blankIntakeValues(): IntakeValues {
  return {
    reference: "",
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
