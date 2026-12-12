import { z } from 'zod';
import { ApiError } from '@/frontend/api';
import type { ExampleShipmentId } from '@/frontend/format';
import {
  activitySchema,
  checkSchema,
  runDetailSchema,
  runSummarySchema,
  settingsSchema,
  shipmentInputSchema,
  shipmentViewSchema,
  userSchema,
  workspaceResponseSchema,
  type ActivityView,
  type AppUser,
  type RunDetail,
  type RunSummary,
  type ShipmentInput,
  type ShipmentView,
  type SystemCheck,
  type WorkspaceData,
  type WorkspaceSettings,
} from '@/lib/saas-contracts';

export { ApiError };

async function readSaasErrorMessage(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const parsed = z.object({ error: z.string().min(1) }).safeParse(await response.json());
      if (parsed.success) {
        return parsed.data.error;
      }
    } else {
      const text = await response.text();
      if (text.trim().length > 0 && text.trim().length < 400) {
        return text.trim();
      }
    }
  } catch {
    // Fall back to status-based message below.
  }

  if (response.status === 401) {
    return 'Sign in to access or modify private workspace records.';
  }
  if (response.status === 403) {
    return 'Your workspace role does not permit this action.';
  }
  if (response.status === 404) {
    return 'The requested record was not found.';
  }
  if (response.status === 409) {
    return 'This shipment was updated elsewhere. Reload the latest version before saving.';
  }
  if (response.status === 429) {
    return 'Rate limit reached. Wait briefly and try again.';
  }
  if (response.status === 503) {
    return 'Database or runtime service is currently unavailable.';
  }
  return `Request failed with status ${response.status}.`;
}

export async function fetchJson<T>(
  input: string,
  init: RequestInit,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new ApiError(await readSaasErrorMessage(response), response.status);
  }

  const json: unknown = await response.json();
  return schema.parse(json);
}

const jsonHeaders = {
  'Content-Type': 'application/json',
};

const modeSchema = z.enum(['demo', 'workspace']);

// Workspace
export async function fetchWorkspace(signal?: AbortSignal): Promise<WorkspaceData> {
  return fetchJson('/api/workspace', { method: 'GET', signal }, workspaceResponseSchema);
}

// Auth
const authMeSchema = z.object({
  user: userSchema.nullable(),
  storageConfigured: z.boolean(),
});

const authUserResponseSchema = z.object({
  user: userSchema,
});

export async function fetchAuthMe(
  signal?: AbortSignal,
): Promise<{ user: AppUser | null; storageConfigured: boolean }> {
  return fetchJson('/api/auth/me', { method: 'GET', signal }, authMeSchema);
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AppUser> {
  const data = await fetchJson(
    '/api/auth/login',
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(payload),
    },
    authUserResponseSchema,
  );
  return data.user;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
  workspaceName: string;
}): Promise<AppUser> {
  const data = await fetchJson(
    '/api/auth/register',
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(payload),
    },
    authUserResponseSchema,
  );
  return data.user;
}

export async function logoutUser(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: jsonHeaders,
    body: JSON.stringify({}),
  });
  if (!response.ok) {
    throw new ApiError(await readSaasErrorMessage(response), response.status);
  }
}

// Shipments
const shipmentsListSchema = z.object({
  shipments: z.array(shipmentViewSchema),
  mode: modeSchema,
});

const shipmentSingleSchema = z.object({
  shipment: shipmentViewSchema,
});

export async function fetchShipments(
  signal?: AbortSignal,
): Promise<{ shipments: ShipmentView[]; mode: 'demo' | 'workspace' }> {
  return fetchJson('/api/shipments', { method: 'GET', signal }, shipmentsListSchema);
}

export async function fetchShipment(
  id: string,
  signal?: AbortSignal,
): Promise<ShipmentView> {
  const data = await fetchJson(
    `/api/shipments/${encodeURIComponent(id)}`,
    { method: 'GET', signal },
    shipmentSingleSchema,
  );
  return data.shipment;
}

export async function createShipment(
  payload: ShipmentInput | { exampleId: ExampleShipmentId },
): Promise<ShipmentView> {
  const validated =
    'exampleId' in payload ? payload : shipmentInputSchema.parse(payload);
  const data = await fetchJson(
    '/api/shipments',
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify(validated),
    },
    shipmentSingleSchema,
  );
  return data.shipment;
}

export async function updateShipment(
  id: string,
  payload: ShipmentInput & { expectedVersion: number },
): Promise<ShipmentView> {
  const { expectedVersion, ...rest } = payload;
  const validatedInput = shipmentInputSchema.parse(rest);
  const data = await fetchJson(
    `/api/shipments/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: jsonHeaders,
      body: JSON.stringify({ expectedVersion, ...validatedInput }),
    },
    shipmentSingleSchema,
  );
  return data.shipment;
}

export async function archiveShipment(
  id: string,
  expectedVersion: number,
): Promise<ShipmentView> {
  const data = await fetchJson(
    `/api/shipments/${encodeURIComponent(id)}/archive`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ expectedVersion }),
    },
    shipmentSingleSchema,
  );
  return data.shipment;
}

// Runs
const runsListSchema = z.object({
  runs: z.array(runSummarySchema),
  mode: modeSchema,
});

const runDetailResponseSchema = z.object({
  run: runDetailSchema,
});

const runRejectResponseSchema = z.object({
  run: z.union([runDetailSchema, runSummarySchema]),
});

export async function fetchRuns(
  signal?: AbortSignal,
): Promise<{ runs: RunSummary[]; mode: 'demo' | 'workspace' }> {
  return fetchJson('/api/runs', { method: 'GET', signal }, runsListSchema);
}

export async function fetchApprovalQueue(signal?: AbortSignal) {
  return fetchJson('/api/runs?view=approvals', { method: 'GET', signal }, runsListSchema);
}

export async function fetchRunDetail(
  id: string,
  signal?: AbortSignal,
): Promise<RunDetail> {
  const data = await fetchJson(
    `/api/runs/${encodeURIComponent(id)}`,
    { method: 'GET', signal },
    runDetailResponseSchema,
  );
  return data.run;
}

export async function rejectRunProposal(
  id: string,
  reason: string,
): Promise<RunDetail | RunSummary> {
  const data = await fetchJson(
    `/api/runs/${encodeURIComponent(id)}/reject`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ reason }),
    },
    runRejectResponseSchema,
  );
  return data.run;
}

// Activity
const activityListSchema = z.object({
  activity: z.array(activitySchema),
  mode: modeSchema,
});

export async function fetchActivity(
  signal?: AbortSignal,
): Promise<{ activity: ActivityView[]; mode: 'demo' | 'workspace' }> {
  return fetchJson('/api/activity', { method: 'GET', signal }, activityListSchema);
}

// Checks
const checksListSchema = z.object({
  checks: z.array(checkSchema),
});

export async function fetchChecks(signal?: AbortSignal): Promise<SystemCheck[]> {
  const data = await fetchJson('/api/checks', { method: 'GET', signal }, checksListSchema);
  return data.checks;
}

export async function runLiveChecks(): Promise<SystemCheck[]> {
  const data = await fetchJson(
    '/api/checks',
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({}),
    },
    checksListSchema,
  );
  return data.checks;
}

// Settings
const settingsGetSchema = z.object({
  settings: settingsSchema,
  mode: modeSchema,
});

const settingsPatchSchema = z.object({
  settings: settingsSchema,
});

export async function fetchSettings(
  signal?: AbortSignal,
): Promise<{ settings: WorkspaceSettings; mode: 'demo' | 'workspace' }> {
  return fetchJson('/api/settings', { method: 'GET', signal }, settingsGetSchema);
}

export async function saveSettings(
  payload: WorkspaceSettings,
): Promise<WorkspaceSettings> {
  const validated = settingsSchema.parse(payload);
  const data = await fetchJson(
    '/api/settings',
    {
      method: 'PATCH',
      headers: jsonHeaders,
      body: JSON.stringify(validated),
    },
    settingsPatchSchema,
  );
  return data.settings;
}
