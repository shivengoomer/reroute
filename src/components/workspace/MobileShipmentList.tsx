import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { ShipmentStatusBadge } from "./StatusBadge";
import { Button } from "@/components/ui/button";
import { computeHoldPenaltyCents, formatCentsExact } from "@/frontend/format";
import type { ShipmentView } from "@/lib/saas-contracts";

/** Mobile presents the same case information and actions without a wide table. */
export function MobileShipmentList({
  shipments,
  canAnalyze = true,
}: {
  shipments: ShipmentView[];
  canAnalyze?: boolean;
}) {
  return (
    <div className="divide-y divide-[#efebef] md:hidden">
      {shipments.length ? (
        shipments.map((s) => (
          <article key={s.id} className="space-y-4 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link
                  href={`/shipments/${encodeURIComponent(s.id)}`}
                  className="text-sm font-semibold text-[#1d1d1d] hover:underline"
                >
                  {s.reference}
                </Link>
                <p className="mt-1 text-xs text-[#696969]">{s.customerName}</p>
              </div>
              <ShipmentStatusBadge status={s.status} />
            </div>
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-[#454245]">
              {s.origin}
              <ArrowRight className="size-3" />
              {s.destination}
            </p>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-[#696969]">Hold penalty</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums">
                  {formatCentsExact(
                    computeHoldPenaltyCents(
                      s.currentEtaDays,
                      s.deadlineDays,
                      s.penaltyPerDayCents,
                    ),
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#696969]">Delivery window</dt>
                <dd className="mt-1 text-[13px]">
                  ETA day {s.currentEtaDays} · Due {s.deadlineDays}
                </dd>
              </div>
            </dl>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/shipments/${encodeURIComponent(s.id)}`}>
                  View case
                  <ArrowUpRight className="size-3" />
                </Link>
              </Button>
              {canAnalyze &&
                s.status !== "archived" &&
                s.status !== "booked" && (
                  <Button asChild variant="secondary" size="sm">
                    <Link
                      href={`/console?scenario=${encodeURIComponent(s.id)}`}
                    >
                      Compare routes
                      <ArrowRight className="size-3" />
                    </Link>
                  </Button>
                )}
            </div>
          </article>
        ))
      ) : (
        <p className="p-6 text-center text-sm text-[#696969]">
          No shipments match this view.
        </p>
      )}
    </div>
  );
}
