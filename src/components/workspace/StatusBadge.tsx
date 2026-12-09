import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import {
  formatCheckStatus,
  formatDecisionLabel,
  formatRunStatus,
  formatShipmentStatus,
} from '@/frontend/format';
import type { DecisionReport } from '@/lib/contracts';
import type { RunSummary, ShipmentView, SystemCheck } from '@/lib/saas-contracts';

export function ShipmentStatusBadge({ status }: { status: ShipmentView['status'] }) {
  const styles: Record<ShipmentView['status'], string> = {
    at_risk: 'border-[#f34a60]/35 bg-[#ffeeee] text-[#8e0b29]',
    on_time: 'border-[#00bbcb]/35 bg-[#eeffff] text-[#006772]',
    booked: 'border-[#151515] bg-[#151515] text-white',
    escalated: 'border-[#eaa700]/40 bg-[#fff7e0] text-[#7a4200]',
    archived: 'border-[#e5e5e5] bg-[#f5f5f5] text-[#646567]',
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-[8px] px-2.5 py-0.5 text-[12px] font-semibold ${styles[status]}`}
    >
      {formatShipmentStatus(status)}
    </Badge>
  );
}

export function RunStatusBadge({ status }: { status: RunSummary['status'] }) {
  const styles: Record<RunSummary['status'], string> = {
    running: 'border-[#00bbcb]/40 bg-[#eeffff] text-[#006772]',
    awaiting_approval: 'border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]',
    hold: 'border-[#dbdbdb] bg-[#f5f5f5] text-[#151515]',
    escalate: 'border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]',
    error: 'border-[#f34a60]/35 bg-[#ffeeee] text-[#8e0b29]',
    cancelled: 'border-[#e5e5e5] bg-[#f5f5f5] text-[#646567]',
    booked: 'border-[#151515] bg-[#151515] text-white',
    completed: 'border-[#00bbcb]/35 bg-[#eeffff] text-[#006772]',
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-[8px] px-2.5 py-0.5 text-[12px] font-semibold ${styles[status]}`}
    >
      {formatRunStatus(status)}
    </Badge>
  );
}

export function DecisionBadge({
  decision,
}: {
  decision: DecisionReport['decision'] | null;
}) {
  if (!decision) {
    return (
      <span className="text-[12.5px] text-[#646567]">—</span>
    );
  }

  const styles: Record<DecisionReport['decision'], string> = {
    recommend_reroute: 'border-[#00bbcb]/35 bg-[#eeffff] text-[#006772]',
    hold: 'border-[#dbdbdb] bg-[#f5f5f5] text-[#151515]',
    escalate: 'border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]',
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-[8px] px-2.5 py-0.5 text-[12px] font-semibold ${styles[decision]}`}
    >
      {formatDecisionLabel(decision)}
    </Badge>
  );
}

export function CheckStatusBadge({ status }: { status: SystemCheck['status'] }) {
  const styles: Record<SystemCheck['status'], string> = {
    pass: 'border-[#00bbcb]/35 bg-[#eeffff] text-[#006772]',
    warning: 'border-[#eaa700]/45 bg-[#fff7e0] text-[#7a4200]',
    fail: 'border-[#f34a60]/35 bg-[#ffeeee] text-[#8e0b29]',
    not_configured: 'border-[#e5e5e5] bg-[#f5f5f5] text-[#646567]',
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-[8px] px-2.5 py-0.5 text-[12px] font-semibold ${styles[status]}`}
    >
      {formatCheckStatus(status)}
    </Badge>
  );
}

export function TierBadge({ tier }: { tier: 'standard' | 'priority' }) {
  return (
    <Badge
      variant="outline"
      className={
        tier === 'priority'
          ? 'rounded-[8px] border-[#eaa700]/40 bg-[#fff7e0] px-2 py-0.5 text-[11.5px] font-semibold text-[#7a4200]'
          : 'rounded-[8px] border-[#e5e5e5] bg-[#f5f5f5] px-2 py-0.5 text-[11.5px] font-semibold text-[#3a3b3c]'
      }
    >
      {tier === 'priority' ? 'Priority' : 'Standard'}
    </Badge>
  );
}

export function SourceBadge({ source }: { source: 'example' | 'workspace' }) {
  return (
    <Badge
      variant="outline"
      className={
        source === 'workspace'
          ? 'rounded-[8px] border-[#00bbcb]/35 bg-[#eeffff] px-2 py-0.5 text-[11.5px] font-semibold text-[#006772]'
          : 'rounded-[8px] border-[#e5e5e5] bg-[#f4f7f7] px-2 py-0.5 text-[11.5px] font-medium text-[#646567]'
      }
    >
      {source === 'workspace' ? 'Private record' : 'Seeded example'}
    </Badge>
  );
}
