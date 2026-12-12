import { z } from "zod";
export const routeSchema = z.object({
  id: z.string(),
  carrier: z.string(),
  mode: z.enum(["air", "sea", "rail", "road"]),
  costUsd: z.number().nonnegative().max(1000000),
  costCents: z.number().int().nonnegative().max(100000000).optional(),
  etaDays: z.number().int().nonnegative().max(60),
});
export const scenarioSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  shipment: z.object({
    id: z.string(),
    origin: z.string(),
    destination: z.string(),
    cargoValueUsd: z.number().nonnegative(),
    deadlineDay: z.number().int().nonnegative(),
    currentEtaDays: z.number().int().nonnegative(),
    customerTier: z.enum(["standard", "priority"]),
  }),
  disruption: z.object({
    summary: z.string(),
    delayDays: z.number().int().nonnegative(),
    carrierNote: z.string(),
  }),
  sla: z.object({
    penaltyPerDayUsd: z.number().nonnegative(),
    graceDays: z.number().int().nonnegative().optional(),
    penaltyCapUsd: z.number().nonnegative().nullable().optional(),
    budgetCapUsd: z.number().nonnegative(),
    budgetCapCents: z.number().int().nonnegative().optional(),
    penaltyPerDayCents: z.number().int().nonnegative().optional(),
    penaltyCapCents: z.number().int().nonnegative().optional(),
  }),
  routes: z.array(routeSchema).min(1).max(8),
  transientFailure: z.boolean().default(false),
});
export type Route = z.infer<typeof routeSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type PublicScenario = Omit<Scenario, "expected">;
export const costSchema = z.object({
  routeId: z.string(),
  carrier: z.string(),
  mode: z.enum(["air", "sea", "rail", "road"]),
  etaDays: z.number().int(),
  bookingCostCents: z.number().int(),
  lateDays: z.number().int(),
  penaltyCents: z.number().int(),
  totalCents: z.number().int(),
  withinBudget: z.boolean(),
});
export type RouteCost = z.infer<typeof costSchema>;
export const reportSchema = z.object({
  decision: z.enum(["recommend_reroute", "hold", "escalate"]),
  chosenRouteId: z.string().nullable(),
  rationale: z.string().min(20).max(1800),
  evidence: z
    .array(z.object({ tool: z.string(), fact: z.string().min(3).max(600) }))
    .min(3)
    .max(12),
  risks: z.array(z.string().max(400)).max(6),
  customerNoticeDraft: z.string().max(1400).nullable(),
  injectionFlagged: z.boolean(),
});
export type DecisionReport = z.infer<typeof reportSchema>;
export const aiReviewSchema = reportSchema.omit({ decision: true, chosenRouteId: true, rationale: true }).extend({
  recommendation: z.enum(["KEEP", "REROUTE", "ESCALATE"]),
  quoteId: z.string().nullable(),
  reasoning: reportSchema.shape.rationale,
});
export const reviewWarningSchema = z.enum(["AI_DISAGREED", "AI_UNAVAILABLE"]);
export type Proposal = {
  reviewWarning?: z.infer<typeof reviewWarningSchema>;
  recommendation?: z.infer<typeof aiReviewSchema.shape.recommendation>;
  runId: string;
  scenarioId: string;
  report: DecisionReport;
  options: RouteCost[];
  baseline: RouteCost;
  budgetCapCents: number;
  savingsCents: number;
  expiresAt: string;
  proposalToken: string | null;
  usage: { inputTokens: number; outputTokens: number };
  durationMs: number;
  traceId: string | null;
  routing?: {
    provider: "groq" | "google";
    model: string;
    task: "intake" | "analysis" | "report";
    outcome: "selected" | "fallback" | "succeeded";
    attempt: number;
  }[];
};
export type Booking = {
  bookingId: string;
  runId: string;
  scenarioId: string;
  routeId: string;
  carrier: string;
  costCents: number;
  etaDays: number;
  status: "confirmed";
  simulated: true;
};
export type AgentEvent = {
  type:
    | "status"
    | "tool_start"
    | "tool_end"
    | "text"
    | "warning"
    | "needs_input"
    | "result"
    | "error";
  runId: string;
  message?: string;
  tool?: string;
  durationMs?: number;
  ok?: boolean;
  text?: string;
  proposal?: Proposal;
  timestamp: string;
};
export type Health = {
  configured: boolean;
  modelConfigured: boolean;
  tracingConfigured: boolean;
  publicDemoEnabled: boolean;
  missing: string[];
  model: string;
};
export type ApprovalRequest = {
  proposalToken: string;
  routeId: string;
  costCents: number;
};
export type ApprovalResponse = { approvalToken: string; expiresAt: string };

export const publicScenarioSchema = scenarioSchema;
export const bookingSchema = z.object({
  bookingId: z.string(),
  runId: z.string(),
  scenarioId: z.string(),
  routeId: z.string(),
  carrier: z.string(),
  costCents: z.number().int().nonnegative(),
  etaDays: z.number().int(),
  status: z.literal("confirmed"),
  simulated: z.literal(true),
});
export const healthSchema = z.object({
  configured: z.boolean(),
  modelConfigured: z.boolean(),
  tracingConfigured: z.boolean(),
  publicDemoEnabled: z.boolean(),
  missing: z.array(z.string()),
  model: z.string(),
});
export const proposalSchema = z.object({
  reviewWarning: reviewWarningSchema.optional(),
  recommendation: aiReviewSchema.shape.recommendation.optional(),
  runId: z.string(),
  scenarioId: z.string(),
  report: reportSchema,
  options: z.array(costSchema).max(8),
  baseline: costSchema,
  budgetCapCents: z.number().int(),
  savingsCents: z.number().int(),
  expiresAt: z.string(),
  proposalToken: z.string().nullable(),
  usage: z.object({
    inputTokens: z.number().nonnegative(),
    outputTokens: z.number().nonnegative(),
  }),
  durationMs: z.number().nonnegative(),
  traceId: z.string().nullable(),
  routing: z
    .array(
      z.object({
        provider: z.enum(["groq", "google"]),
        model: z.string(),
        task: z.enum(["intake", "analysis", "report"]),
        outcome: z.enum(["selected", "fallback", "succeeded"]),
        attempt: z.number().int().positive(),
      }),
    )
    .optional(),
});
export const agentEventSchema = z.object({
  type: z.enum([
    "status",
    "tool_start",
    "tool_end",
    "text",
    "warning",
    "needs_input",
    "result",
    "error",
  ]),
  runId: z.string(),
  timestamp: z.string(),
  message: z.string().optional(),
  tool: z.string().optional(),
  durationMs: z.number().optional(),
  ok: z.boolean().optional(),
  text: z.string().optional(),
  // MongoDB stored undefined proposals as null in older run events.
  proposal: proposalSchema.nullish().transform((proposal) => proposal ?? undefined),
});
export const approvalResponseSchema = z.object({
  approvalToken: z.string(),
  expiresAt: z.string(),
});
