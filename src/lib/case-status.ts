import { z } from "zod";

export const caseStatusSchema = z.enum([
  "DRAFT", "VERIFIED", "ANALYZED", "DECIDED", "PENDING_APPROVAL",
  "APPROVED", "REJECTED", "BOOKED",
]);
export type CaseStatus = z.infer<typeof caseStatusSchema>;

const transitions: Record<CaseStatus, readonly CaseStatus[]> = {
  DRAFT: ["VERIFIED"],
  VERIFIED: ["DRAFT", "ANALYZED"],
  ANALYZED: ["DRAFT", "DECIDED"],
  DECIDED: ["DRAFT", "ANALYZED", "PENDING_APPROVAL"],
  PENDING_APPROVAL: ["DRAFT", "ANALYZED", "APPROVED", "REJECTED"],
  APPROVED: ["DRAFT", "ANALYZED", "BOOKED"],
  REJECTED: ["DRAFT", "ANALYZED"],
  BOOKED: [],
};

export function canTransitionCase(from: CaseStatus, to: CaseStatus): boolean {
  return transitions[from].includes(to);
}

export const caseTransitionSchema = z.object({
  caseId: z.string(),
  from: caseStatusSchema.nullable(),
  to: caseStatusSchema,
  actor: z.string(),
  timestamp: z.string(),
  note: z.string(),
});
export type CaseTransition = z.infer<typeof caseTransitionSchema>;
