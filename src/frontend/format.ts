import type { DecisionReport, RouteCost } from '@/lib/contracts';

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

export function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
