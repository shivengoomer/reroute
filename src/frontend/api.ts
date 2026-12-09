import { z } from 'zod';
import { publicScenarioSchema, healthSchema, approvalResponseSchema, bookingSchema, agentEventSchema } from '@/lib/contracts';
import type {
  AgentEvent,
  ApprovalRequest,
  ApprovalResponse,
  Booking,
  Health,
  PublicScenario,
} from '@/lib/contracts';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const data = z.object({error:z.unknown().optional()}).parse(await response.json());
      if (typeof data.error === 'string' && data.error.trim().length > 0) {
        return data.error;
      }
    } else {
      const text = await response.text();
      if (text.trim().length > 0 && text.trim().length < 400) {
        return text.trim();
      }
    }
  } catch {
    // Fall back to HTTP status message below.
  }

  if (response.status === 429) {
    return 'Rate limit reached for public demo runs. Wait briefly and try again.';
  }
  if (response.status === 503) {
    return 'Live agent execution is not currently configured or available on this deployment.';
  }
  return `Request failed with status ${response.status}.`;
}

export async function fetchScenarios(
  signal?: AbortSignal,
): Promise<PublicScenario[]> {
  const response = await fetch('/api/scenarios', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return z.object({scenarios:z.array(publicScenarioSchema)}).parse(await response.json()).scenarios;
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch('/api/health', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return healthSchema.parse(await response.json());
}

export async function streamAgentRun(
  scenarioId: string,
  onEvent: (event: AgentEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch('/api/agent', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/x-ndjson',
    },
    body: JSON.stringify({ scenarioId }),
    signal,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  if (!response.body) {
    throw new ApiError('Streaming response body is unavailable.', 502);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      if (signal.aborted) {
        await reader.cancel().catch(() => undefined);
        throw new DOMException('Analysis stopped by user.', 'AbortError');
      }

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        const parsed = agentEventSchema.parse(JSON.parse(line));
        onEvent(parsed);
      }
    }

    buffer += decoder.decode();
    const trailing = buffer.trim();
    if (trailing.length > 0 && !signal.aborted) {
      const parsed = agentEventSchema.parse(JSON.parse(trailing));
      onEvent(parsed);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function approveReroute(
  payload: ApprovalRequest,
  signal?: AbortSignal,
): Promise<ApprovalResponse> {
  const response = await fetch('/api/approve', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return approvalResponseSchema.parse(await response.json());
}

export async function bookReroute(
  payload: { approvalToken: string; routeId: string; costCents: number },
  signal?: AbortSignal,
): Promise<Booking> {
  const response = await fetch('/api/book', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return bookingSchema.parse(await response.json());
}
