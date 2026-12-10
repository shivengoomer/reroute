import { z } from "zod";
import { fetchJson } from "./saas-api";
import { intakeSchema, type IntakeValues } from "@/lib/intake-contracts";
import {
  workflowResponseSchema,
  shipmentViewSchema,
} from "@/lib/saas-contracts";
import type { WorkflowAction } from "@/lib/workflow-contracts";
const json = { "Content-Type": "application/json" };
export const fetchIntakes = (signal?: AbortSignal) =>
  fetchJson(
    "/api/intakes",
    { method: "GET", signal },
    z.object({ intakes: z.array(intakeSchema) }),
  );
export const fetchIntake = (id: string, signal?: AbortSignal) =>
  fetchJson(
    `/api/intakes/${encodeURIComponent(id)}`,
    { method: "GET", signal },
    z.object({ intake: intakeSchema }),
  );
export const prepareIntake = (
  body:
    | FormData
    | {
        sourceName: string;
        sourceText: string;
        extractor: "labeled_text" | "ai";
      },
  signal: AbortSignal,
) =>
  fetchJson(
    "/api/intakes",
    {
      method: "POST",
      signal,
      ...(body instanceof FormData
        ? { body }
        : { body: JSON.stringify(body), headers: json }),
    },
    z.object({ intake: intakeSchema }),
  );
export const saveIntakeDraft = (
  id: string,
  expectedVersion: number,
  values: IntakeValues,
) =>
  fetchJson(
    `/api/intakes/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ expectedVersion, values }),
    },
    z.object({ intake: intakeSchema }),
  );
export const verifyIntake = (id: string, expectedVersion: number) =>
  fetchJson(
    `/api/intakes/${encodeURIComponent(id)}/confirm`,
    {
      method: "POST",
      headers: json,
      body: JSON.stringify({ expectedVersion, factsConfirmed: true }),
    },
    z.object({ shipment: shipmentViewSchema }),
  );
export const fetchCaseWorkflow = (id: string, signal?: AbortSignal) =>
  fetchJson(
    `/api/shipments/${encodeURIComponent(id)}/workflow`,
    { method: "GET", signal },
    workflowResponseSchema,
  );
export const submitCaseCheckpoint = (id: string, action: WorkflowAction) =>
  fetchJson(
    `/api/shipments/${encodeURIComponent(id)}/workflow`,
    { method: "POST", headers: json, body: JSON.stringify(action) },
    workflowResponseSchema,
  );
