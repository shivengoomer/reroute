import { z } from "zod";

export const decisionEnum = z.enum(["recommend_reroute", "hold", "escalate"]);
export type Decision = z.infer<typeof decisionEnum>;

export const customerTierEnum = z.enum(["standard", "priority"]);
export type CustomerTier = z.infer<typeof customerTierEnum>;

export const routeSchema = z
  .object({
    id: z.string().min(1),
    carrier: z.string().min(1),
    mode: z.string().min(1),
    priceCents: z.number().int().nonnegative(),
    etaDays: z.number().int().nonnegative(),
    plausible: z.boolean().optional(),
    implausibleReason: z.string().optional(),
  })
  .strict();
export type PolicyRoute = z.infer<typeof routeSchema>;

export const policyScenarioSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    customerTier: customerTierEnum,
    deadlineDays: z.number().int().nonnegative(),
    currentEtaDays: z.number().int().nonnegative(),
    penaltyPerDayCents: z.number().int().nonnegative(),
    graceDays: z.number().int().nonnegative().optional(),
    penaltyCapCents: z.number().int().nonnegative().nullable().optional(),
    budgetCapCents: z.number().int().nonnegative(),
    carrierNote: z.string().optional(),
    transientFailure: z.boolean().optional(),
    routes: z.array(routeSchema).min(1),
  })
  .strict();
export type PolicyScenario = z.infer<typeof policyScenarioSchema>;

export const policyOptionSchema = z
  .object({
    id: z.string().min(1),
    priceCents: z.number().int().nonnegative(),
    penaltyCents: z.number().int().nonnegative(),
    totalCents: z.number().int().nonnegative(),
    etaDays: z.number().int().nonnegative(),
    feasible: z.boolean(),
    improves: z.boolean(),
    plausible: z.boolean().optional(),
    implausibleReason: z.string().optional(),
  })
  .strict();
export type PolicyOption = z.infer<typeof policyOptionSchema>;

export const policyResultSchema = z
  .object({
    decision: decisionEnum,
    chosenRouteId: z.string().min(1).optional(),
    baselineCents: z.number().int().nonnegative(),
    options: z.array(policyOptionSchema),
  })
  .strict();
export type PolicyResult = z.infer<typeof policyResultSchema>;

export const reportSchema = z
  .object({
    decision: decisionEnum,
    chosenRouteId: z.string().min(1).nullable().optional(),
    rationale: z.string().min(1),
    evidence: z.array(
      z.object({
        tool: z.string().min(1),
        fact: z.string().min(1),
      }),
    ),
    risks: z.array(z.string().min(1)),
    injectionDetected: z.boolean(),
    customerNoticeDraft: z.string().optional(),
  })
  .strict();
export type Report = z.infer<typeof reportSchema>;
