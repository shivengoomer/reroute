import { z } from "zod";
export const closureSchema = z.object({
  disposition: z.enum(["booking_verified", "held", "escalated"]),
  note: z.string(),
  verifiedBy: z.string(),
  verifiedByName: z.string(),
  verifiedAt: z.string(),
  runId: z.string(),
  bookingId: z.string().nullable(),
});
export const caseWorkflowSchema = z.object({
  verifiedVersion: z.number().int().nullable().default(null),
  verifiedAt: z.string().nullable().default(null),
  verifiedBy: z.string().nullable().default(null),
  verifiedByName: z.string().nullable().default(null),
  question: z.string().nullable().default(null),
  answer: z.string().nullable().default(null),
  closure: closureSchema.nullable().default(null),
});
export type CaseWorkflow = z.infer<typeof caseWorkflowSchema>;
export const blankWorkflow = (): CaseWorkflow => caseWorkflowSchema.parse({});
export const workflowActionSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("verify"),
      expectedVersion: z.number().int().positive(),
      expectedWorkflowRevision: z.number().int().nonnegative(),
      checks: z
        .object({
          destination: z.literal(true),
          deadline: z.literal(true),
          budget: z.literal(true),
          quotes: z.literal(true),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      action: z.literal("ask"),
      expectedVersion: z.number().int().positive(),
      expectedWorkflowRevision: z.number().int().nonnegative(),
      question: z.string().trim().min(8).max(800),
    })
    .strict(),
  z
    .object({
      action: z.literal("answer"),
      expectedVersion: z.number().int().positive(),
      expectedWorkflowRevision: z.number().int().nonnegative(),
      answer: z.string().trim().min(8).max(800),
    })
    .strict(),
  z
    .object({
      action: z.literal("close"),
      expectedVersion: z.number().int().positive(),
      expectedWorkflowRevision: z.number().int().nonnegative(),
      disposition: z.enum(["booking_verified", "held", "escalated"]),
      note: z.string().trim().min(10).max(1200),
      checks: z
        .object({
          receipt: z.literal(true),
          details: z.literal(true),
          notice: z.literal(true),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      action: z.literal("reopen"),
      expectedVersion: z.number().int().positive(),
      expectedWorkflowRevision: z.number().int().nonnegative(),
      reason: z.string().trim().min(8).max(800),
    })
    .strict(),
]);
export type WorkflowAction = z.infer<typeof workflowActionSchema>;
export const workflowStageSchema = z.enum([
  "verify_facts",
  "needs_input",
  "ready",
  "running",
  "review_decision",
  "awaiting_approval",
  "verify_outcome",
  "closed",
  "archived",
]);
export type WorkflowStage = z.infer<typeof workflowStageSchema>;
