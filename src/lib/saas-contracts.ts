import { caseWorkflowSchema, workflowStageSchema } from "./workflow-contracts";
import { z } from "zod";
import {
  agentEventSchema,
  proposalSchema,
  bookingSchema,
  publicScenarioSchema,
} from "./contracts";
export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: z.enum(["operator", "manager", "viewer"]),
  workspaceId: z.string(),
});
export type AppUser = z.infer<typeof userSchema>;
const cents = z.number().int().min(0).max(100000000);
export const currencyEnum = z.enum(["USD", "INR", "EUR"]);
export type ShipmentCurrency = z.infer<typeof currencyEnum>;
export const shipmentInputSchema = z
  .object({
    reference: z.string().trim().min(2).max(60),
    customerName: z.string().trim().min(2).max(100),
    origin: z.string().trim().min(2).max(120),
    destination: z.string().trim().min(2).max(120),
    currency: currencyEnum.optional(),
    cargoValueCents: cents,
    deadlineDays: z.number().int().min(0).max(60),
    currentEtaDays: z.number().int().min(0).max(60),
    customerTier: z.enum(["standard", "priority"]),
    penaltyPerDayCents: cents,
    budgetCapCents: cents,
    disruptionSummary: z.string().trim().min(5).max(1200),
    carrierNote: z.string().max(2000),
    routes: z
      .array(
        z
          .object({
            id: z.string().trim().min(1).max(40),
            carrier: z.string().trim().min(2).max(80),
            mode: z.enum(["air", "sea", "rail", "road"]),
            priceCents: cents,
            etaDays: z.number().int().min(0).max(60),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict()
  .superRefine((value, context) => {
    if (new Set(value.routes.map((r) => r.id)).size !== value.routes.length)
      context.addIssue({
        code: "custom",
        path: ["routes"],
        message: "Each route needs a unique ID.",
      });
    if (value.origin.toLowerCase() === value.destination.toLowerCase())
      context.addIssue({
        code: "custom",
        path: ["destination"],
        message: "Origin and destination must be different.",
      });
  });
export type ShipmentInput = z.infer<typeof shipmentInputSchema>;
export const shipmentViewSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  reference: z.string(),
  customerName: z.string(),
  origin: z.string(),
  destination: z.string(),
  currency: currencyEnum.default("USD"),
  status: z.enum(["at_risk", "on_time", "booked", "escalated", "archived"]),
  source: z.enum(["example", "workspace"]),
  deadlineDays: z.number(),
  currentEtaDays: z.number(),
  budgetCapCents: z.number(),
  penaltyPerDayCents: z.number(),
  cargoValueCents: z.number(),
  customerTier: z.enum(["standard", "priority"]),
  disruptionSummary: z.string(),
  carrierNote: z.string(),
  routes: shipmentInputSchema.shape.routes,
  createdAt: z.string(),
  updatedAt: z.string(),
  latestRunId: z.string().nullable(),
  workflow: caseWorkflowSchema.default(() => caseWorkflowSchema.parse({})),
  workflowRevision: z.number().int().nonnegative().default(0),
  intakeId: z.string().nullable().default(null),
});
export type ShipmentView = z.infer<typeof shipmentViewSchema>;
export const runSummarySchema = z.object({
  id: z.string(),
  scenarioId: z.string(),
  shipmentId: z.string(),
  shipmentReference: z.string(),
  title: z.string(),
  mode: z.enum(["live", "preview"]),
  status: z.enum([
    "running",
    "needs_input",
    "awaiting_approval",
    "hold",
    "escalate",
    "error",
    "cancelled",
    "booked",
    "completed",
  ]),
  decision: z.enum(["recommend_reroute", "hold", "escalate"]).nullable(),
  chosenRouteId: z.string().nullable(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
  durationMs: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  error: z.string().nullable(),
});
export type RunSummary = z.infer<typeof runSummarySchema>;
export const runDetailSchema = runSummarySchema.extend({
  events: z.array(agentEventSchema).max(80).default([]),
  eligibilityReason: z.string().nullable().default(null),
  proposal: proposalSchema.nullable(),
  booking: bookingSchema.nullable(),
});
export type RunDetail = z.infer<typeof runDetailSchema>;
export const activitySchema = z.object({
  id: z.string(),
  kind: z.string(),
  message: z.string(),
  entityId: z.string().nullable(),
  actor: z.string(),
  createdAt: z.string(),
});
export type ActivityView = z.infer<typeof activitySchema>;
export const settingsSchema = z
  .object({
    workspaceName: z.string().trim().min(2).max(80),
    operatorName: z.string().trim().min(2).max(80),
    timezone: z.enum([
      "UTC",
      "Asia/Kolkata",
      "Europe/London",
      "Europe/Amsterdam",
      "America/New_York",
    ]),
    currency: z.literal("USD"),
    defaultBudgetCents: cents,
    defaultPenaltyCents: cents,
  })
  .strict();
export type WorkspaceSettings = z.infer<typeof settingsSchema>;
export const checkSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["pass", "warning", "fail", "not_configured"]),
  detail: z.string(),
  checkedAt: z.string(),
});
export type SystemCheck = z.infer<typeof checkSchema>;
export const workspaceResponseSchema = z.object({
  mode: z.enum(["demo", "workspace"]),
  user: userSchema.nullable(),
  storageConfigured: z.boolean(),
  shipments: z.array(shipmentViewSchema),
  runs: z.array(runSummarySchema),
  activity: z.array(activitySchema),
  settings: settingsSchema,
  checks: z.array(checkSchema),
});
export type WorkspaceData = z.infer<typeof workspaceResponseSchema>;
export const scenarioSnapshotSchema = publicScenarioSchema;

export const workflowResponseSchema = z.object({
  shipment: shipmentViewSchema,
  stage: workflowStageSchema,
  run: runDetailSchema.nullable(),
  nextAction: z.object({ label: z.string(), href: z.string() }).nullable(),
});
export type WorkflowResponse = z.infer<typeof workflowResponseSchema>;
