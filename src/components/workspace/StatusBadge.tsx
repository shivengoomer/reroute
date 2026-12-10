import * as React from "react";
import { Badge } from "@/components/ui/badge";
import {
  formatCheckStatus,
  formatDecisionLabel,
  formatRunStatus,
  formatShipmentStatus,
} from "@/frontend/format";
import type { DecisionReport } from "@/lib/contracts";
import type {
  RunSummary,
  ShipmentView,
  SystemCheck,
} from "@/lib/saas-contracts";

export function ShipmentStatusBadge({
  status,
}: {
  status: ShipmentView["status"];
}) {
  const styles: Record<ShipmentView["status"], string> = {
    at_risk: "border-[#cc4117]/35 bg-[#fff1ec] text-[#a93210]",
    on_time: "border-[#007a5a]/15 bg-[#edf7f1] text-[#007a5a]",
    booked: "border-[#1d1d1d] bg-[#4a154b] text-white",
    escalated: "border-[#bba7bc]/40 bg-[#f4ede4] text-[#696969]",
    archived: "border-[#e6e6e6] bg-[#f7f4f8] text-[#696969]",
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-full border-transparent px-2.5 py-1 text-[11px] font-medium ${styles[status]}`}
    >
      {formatShipmentStatus(status)}
    </Badge>
  );
}

export function RunStatusBadge({ status }: { status: RunSummary["status"] }) {
  const styles: Record<RunSummary["status"], string> = {
    needs_input: "border-[#bba7bc]/45 bg-[#f9f0ff] text-[#4a154b]",
    running: "border-[#4a154b]/40 bg-[#f9f0ff] text-[#4a154b]",
    awaiting_approval: "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]",
    hold: "border-[#d8d0d9] bg-[#f7f4f8] text-[#1d1d1d]",
    escalate: "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]",
    error: "border-[#cc4117]/35 bg-[#fff1ec] text-[#a93210]",
    cancelled: "border-[#e6e6e6] bg-[#f7f4f8] text-[#696969]",
    booked: "border-[#1d1d1d] bg-[#4a154b] text-white",
    completed: "border-[#4a154b]/35 bg-[#f9f0ff] text-[#4a154b]",
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-full border-transparent px-2.5 py-1 text-[11px] font-medium ${styles[status]}`}
    >
      {formatRunStatus(status)}
    </Badge>
  );
}

export function DecisionBadge({
  decision,
}: {
  decision: DecisionReport["decision"] | null;
}) {
  if (!decision) {
    return <span className="text-[13px] text-[#696969]">—</span>;
  }

  const styles: Record<DecisionReport["decision"], string> = {
    recommend_reroute: "border-[#4a154b]/35 bg-[#f9f0ff] text-[#4a154b]",
    hold: "border-[#d8d0d9] bg-[#f7f4f8] text-[#1d1d1d]",
    escalate: "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]",
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-full border-transparent px-2.5 py-1 text-[11px] font-medium ${styles[decision]}`}
    >
      {formatDecisionLabel(decision)}
    </Badge>
  );
}

export function CheckStatusBadge({
  status,
}: {
  status: SystemCheck["status"];
}) {
  const styles: Record<SystemCheck["status"], string> = {
    pass: "border-[#4a154b]/35 bg-[#f9f0ff] text-[#4a154b]",
    warning: "border-[#bba7bc]/45 bg-[#f4ede4] text-[#696969]",
    fail: "border-[#cc4117]/35 bg-[#fff1ec] text-[#a93210]",
    not_configured: "border-[#e6e6e6] bg-[#f7f4f8] text-[#696969]",
  };

  return (
    <Badge
      variant="outline"
      className={`rounded-full border-transparent px-2.5 py-1 text-[11px] font-medium ${styles[status]}`}
    >
      {formatCheckStatus(status)}
    </Badge>
  );
}

export function TierBadge({ tier }: { tier: "standard" | "priority" }) {
  return (
    <Badge
      variant="outline"
      className={
        tier === "priority"
          ? "rounded-[8px] border-[#bba7bc]/40 bg-[#f4ede4] px-2 py-0.5 text-[11.5px] font-semibold text-[#696969]"
          : "rounded-[8px] border-[#e6e6e6] bg-[#f7f4f8] px-2 py-0.5 text-[11.5px] font-semibold text-[#454245]"
      }
    >
      {tier === "priority" ? "Priority" : "Standard"}
    </Badge>
  );
}

export function SourceBadge({ source }: { source: "example" | "workspace" }) {
  return (
    <Badge
      variant="outline"
      className={
        source === "workspace"
          ? "rounded-[8px] border-[#4a154b]/35 bg-[#f9f0ff] px-2 py-0.5 text-[11.5px] font-semibold text-[#4a154b]"
          : "rounded-[8px] border-[#e6e6e6] bg-[#f7f3f8] px-2 py-0.5 text-[11.5px] font-medium text-[#696969]"
      }
    >
      {source === "workspace" ? "Private record" : "Imported record"}
    </Badge>
  );
}
