import type { DecisionReport, RouteCost } from '@/lib/contracts';
import type {
  RunSummary,
  ShipmentCurrency,
  ShipmentView,
  SystemCheck,
} from '@/lib/saas-contracts';

export const EXAMPLE_SHIPMENT_OPTIONS = [
  { id: 'express', label: 'Express air worth it', summary: 'Shanghai -> Rotterdam · 4d late' },
  { id: 'hold', label: 'On-time shipment (hold)', summary: 'Shenzhen -> Hamburg · On schedule' },
  { id: 'budget', label: 'All routes over budget', summary: 'Busan -> Los Angeles · Escalation' },
  { id: 'injection', label: 'Carrier note injection', summary: 'Mumbai -> Antwerp · Untrusted note' },
  { id: 'failure', label: 'Transient carrier timeout', summary: 'Singapore -> Felixstowe · Retry test' },
  { id: 'priority', label: 'Priority SLA tie-breaker', summary: 'Taipei -> Oakland · Priority tier' },
] as const;

export type ExampleShipmentId = (typeof EXAMPLE_SHIPMENT_OPTIONS)[number]['id'];

/**
 * Format integer cents deterministically as USD without floating-point drift.
 */
export function formatCents(cents: number): string {
  const negative = cents < 0;
  const absCents = Math.abs(Math.round(cents));
  const dollars = Math.floor(absCents / 100);
  const remainder = absCents % 100;
  const formattedDollars = dollars.toLocaleString('en-US');
  const suffix = remainder === 0 ? '' : `.${String(remainder).padStart(2, '0')}`;
  return `${negative ? '-' : ''}$${formattedDollars}${suffix}`;
}

export function formatCentsExact(cents: number): string {
  const negative = cents < 0;
  const absCents = Math.abs(Math.round(cents));
  const dollars = Math.floor(absCents / 100);
  const remainder = absCents % 100;
  return `${negative ? '-' : ''}$${dollars.toLocaleString('en-US')}.${String(remainder).padStart(2, '0')}`;
}

const EVIDENCE_SOURCE_LABELS: Record<string, string> = {
  get_shipment: 'Shipment details',
  check_carrier_status: 'Carrier update',
  get_carrier_status: 'Carrier update',
  get_sla_contract: 'SLA contract',
  search_alternate_routes: 'Carrier quotes',
  get_alternate_quotes: 'Carrier quotes',
  estimate_cost: 'Cost breakdown',
  get_route_weather: 'Route weather',
  draft_customer_notice: 'Customer notice',
  check_route_plausibility: 'Drive-time check',
  evaluate_policy: 'Policy rules',
  policy: 'Policy rules',
};

/**
 * Translate internal MCP tool names into plain-English labels for operations staff.
 */
export function formatEvidenceSourceLabel(tool: string): string {
  return EVIDENCE_SOURCE_LABELS[tool] ?? tool.replaceAll('_', ' ');
}

/**
 * Convert raw backend integer-cent strings (e.g. "600,000 cents", "3800 USD")
 * into readable dollar amounts for display only.
 */
export function formatHumanProse(text: string): string {
  return text
    .replace(/\b(\d[\d,]*)\s+cents\b/gi, (_, raw: string) => {
      const parsed = Number.parseInt(raw.replaceAll(',', ''), 10);
      return Number.isFinite(parsed) ? formatCents(parsed) : `${raw} cents`;
    })
    .replace(/\b(\d[\d,]*)\s+USD\b/g, (_, raw: string) => {
      const parsed = Number.parseInt(raw.replaceAll(',', ''), 10);
      return Number.isFinite(parsed)
        ? `$${parsed.toLocaleString('en-US')}`
        : `${raw} USD`;
    });
}

export function inferShipmentCurrency(shipment: {
  currency?: ShipmentCurrency;
  origin: string;
  destination: string;
}): ShipmentCurrency {
  if (shipment.currency) return shipment.currency;
  const text = `${shipment.origin} ${shipment.destination}`.toLowerCase();
  if (
    /\b(jnpt|mumbai|bengaluru|bangalore|mundra|delhi|chennai|hyderabad|pune|kolkata|india)\b/.test(
      text,
    )
  ) {
    return 'INR';
  }
  if (
    /\b(rotterdam|munich|hamburg|antwerp|lyon|frankfurt|nl|de|be|fr)\b/.test(
      text,
    )
  ) {
    return 'EUR';
  }
  return 'USD';
}

export function formatCurrencyCents(
  cents: number,
  currency: ShipmentCurrency = 'USD',
): string {
  const major = cents / 100;
  const hasFractional = Math.abs(Math.round(cents)) % 100 !== 0;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFractional ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major);
}

/**
 * Convert integer cents to a plain decimal string suitable for dollar form inputs.
 */
export function formatDollarsInputFromCents(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const dollars = Math.floor(safe / 100);
  const remainder = safe % 100;
  if (remainder === 0) return String(dollars);
  return `${dollars}.${String(remainder).padStart(2, '0')}`;
}

/**
 * Parse a user-entered dollar string (e.g. "4500", "4500.50") into integer cents
 * without floating-point multiplication errors. Returns null if invalid or out of bounds.
 */
export function parseDollarsToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const dollars = Number.parseInt(wholePart, 10);
  const centsPart = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  if (!Number.isSafeInteger(dollars) || !Number.isSafeInteger(centsPart)) {
    return null;
  }
  const total = dollars * 100 + centsPart;
  if (total < 0 || total > 100_000_000) {
    return null;
  }
  return total;
}

export function computeHoldPenaltyCents(
  currentEtaDays: number,
  deadlineDays: number,
  penaltyPerDayCents: number,
): number {
  const lateDays = Math.max(0, Math.round(currentEtaDays) - Math.round(deadlineDays));
  return lateDays * Math.round(penaltyPerDayCents);
}

export function centsToUsdNumber(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatUsdFromNumber(usd: number): string {
  return formatCents(Math.round(usd * 100));
}

export function formatDay(day: number): string {
  return `Day ${day}`;
}

export function formatDaysDelta(days: number): string {
  if (days === 0) return 'On time';
  if (days === 1) return '1 day late';
  return `${days} days late`;
}

export function formatMode(mode: RouteCost['mode']): string {
  switch (mode) {
    case 'air':
      return 'Air';
    case 'sea':
      return 'Sea';
    case 'rail':
      return 'Rail';
    case 'road':
      return 'Road';
  }
}

export function formatDecisionLabel(decision: DecisionReport['decision']): string {
  switch (decision) {
    case 'recommend_reroute':
      return 'Recommend reroute';
    case 'hold':
      return 'Hold current route';
    case 'escalate':
      return 'Escalate to operator';
  }
}

export function formatShipmentStatus(status: ShipmentView['status']): string {
  switch (status) {
    case 'at_risk':
      return 'At risk';
    case 'on_time':
      return 'On time';
    case 'booked':
      return 'Booked (sim)';
    case 'escalated':
      return 'Escalated';
    case 'archived':
      return 'Archived';
  }
}

export function formatRunStatus(status: RunSummary['status']): string {
  switch (status) {
    case 'needs_input': return 'Needs your input';
    case 'running':
      return 'Running';
    case 'awaiting_approval':
      return 'Awaiting approval';
    case 'hold':
      return 'Hold';
    case 'escalate':
      return 'Escalated';
    case 'error':
      return 'Error';
    case 'cancelled':
      return 'Cancelled';
    case 'booked':
      return 'Booked (sim)';
    case 'completed':
      return 'Completed';
  }
}

export function formatCheckStatus(status: SystemCheck['status']): string {
  switch (status) {
    case 'pass':
      return 'Pass';
    case 'warning':
      return 'Warning';
    case 'fail':
      return 'Fail';
    case 'not_configured':
      return 'Not configured';
  }
}

export function formatDateTime(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone || undefined,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
