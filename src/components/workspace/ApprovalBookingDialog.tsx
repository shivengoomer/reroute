'use client';

import * as React from 'react';
import type { Booking, Proposal, RouteCost } from '@/lib/contracts';
import { formatCentsExact, formatDay, formatMode } from '@/frontend/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';

export interface InMemoryApproval {
  approvalToken: string;
  expiresAt: string;
  runId: string;
  routeId: string;
  costCents: number;
}

interface ApprovalBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: Proposal;
  chosenOption: RouteCost;
  approval: InMemoryApproval | null;
  booking: Booking | null;
  isApproving: boolean;
  isBooking: boolean;
  actionError: string | null;
  onApprove: () => void;
  onConfirmBook: () => void;
  onClearExpiredApproval: () => void;
}

export function ApprovalBookingDialog({
  open,
  onOpenChange,
  proposal,
  chosenOption,
  approval,
  booking,
  isApproving,
  isBooking,
  actionError,
  onApprove,
  onConfirmBook,
  onClearExpiredApproval,
}: ApprovalBookingDialogProps) {
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());

  React.useEffect(() => {
    if (!open) return;
    const immediate = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [open]);

  const approvalExpiresMs = approval ? Date.parse(approval.expiresAt) : NaN;
  const approvalMatchesQuote =
    approval !== null &&
    approval.runId === proposal.runId &&
    approval.routeId === chosenOption.routeId &&
    approval.costCents === chosenOption.bookingCostCents;
  const approvalExpired =
    approval !== null &&
    (!Number.isFinite(approvalExpiresMs) || nowMs >= approvalExpiresMs);

  React.useEffect(() => {
    if (open && approval && (!approvalMatchesQuote || approvalExpired)) {
      onClearExpiredApproval();
    }
  }, [open, approval, approvalMatchesQuote, approvalExpired, onClearExpiredApproval]);

  const proposalExpiresMs = Date.parse(proposal.expiresAt);
  const proposalExpired =
    Number.isFinite(proposalExpiresMs) && nowMs >= proposalExpiresMs && !approval;

  const hasValidApproval =
    approval !== null && approvalMatchesQuote && !approvalExpired;

  const remainingApprovalSec = hasValidApproval
    ? Math.max(0, Math.ceil((approvalExpiresMs - nowMs) / 1000))
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] rounded-[20px] border-[#e5e5e5] bg-white p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge className="rounded-md bg-[#fff7e0] text-[#7a4200] border border-[#eaa700]/40 text-[12px]">
              Explicit human approval
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-[#e5e5e5] bg-[#f5f5f5] text-[#3a3b3c] text-[12px]"
            >
              Simulated booking
            </Badge>
          </div>
          <DialogTitle className="mt-2 font-sora text-[22px] text-[#151515]">
            Review exact reroute quote
          </DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.55] text-[#646567]">
            Your approval applies only to the route and price shown below. Review the quote,
            then confirm the simulated booking in the next step.
          </DialogDescription>
        </DialogHeader>

        {/* Exact route / price / ETA summary */}
        <div className="rounded-[16px] border border-[#f0f0f0] bg-[#fbfbfb] p-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13.5px]">
            <div>
              <dt className="text-[#646567]">Carrier</dt>
              <dd className="font-semibold text-[#151515]">{chosenOption.carrier}</dd>
            </div>
            <div>
              <dt className="text-[#646567]">Route ID · Mode</dt>
              <dd className="font-mono text-[13px] font-semibold text-[#151515]">
                {chosenOption.routeId} · {formatMode(chosenOption.mode)}
              </dd>
            </div>
            <div>
              <dt className="text-[#646567]">Exact booking cost</dt>
              <dd className="font-sora text-[18px] text-[#151515]">
                {formatCentsExact(chosenOption.bookingCostCents)}
              </dd>
            </div>
            <div>
              <dt className="text-[#646567]">Estimated arrival</dt>
              <dd className="font-sora text-[18px] text-[#006772]">
                {formatDay(chosenOption.etaDays)}
              </dd>
            </div>
            <div>
              <dt className="text-[#646567]">SLA penalty</dt>
              <dd className="font-mono text-[#3a3b3c]">
                {formatCentsExact(chosenOption.penaltyCents)}
              </dd>
            </div>
            <div>
              <dt className="text-[#646567]">Total savings vs. hold</dt>
              <dd className="font-mono font-semibold text-[#006772]">
                {formatCentsExact(proposal.savingsCents)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Mock disclaimer */}
        <div className="rounded-xl border border-[#e5e5e5] bg-[#f4f7f7] px-3.5 py-3 text-[13px] leading-[1.5] text-[#3a3b3c]">
          <strong className="font-semibold text-[#151515]">Mock booking notice:</strong> Carrier
          quotes are sample data and confirmation creates a simulated booking.
          No real freight contract or payment occurs.
        </div>

        {/* Step status */}
        {booking ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#00bbcb]/45 bg-[#eeffff] p-3.5 text-[13.5px] text-[#006772]"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-semibold">Simulated booking confirmed</div>
              <div className="mt-0.5 font-mono text-[12.5px]">
                Confirmation {booking.bookingId} · {booking.carrier} ({booking.routeId}) ·{' '}
                {formatCentsExact(booking.costCents)}
              </div>
            </div>
          </div>
        ) : hasValidApproval ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#00bbcb]/40 bg-[#eeffff] p-3.5 text-[13px] text-[#006772]"
          >
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              Quote approved (valid for {remainingApprovalSec}s). Click{' '}
              <strong className="font-semibold">Confirm simulated booking</strong> to complete the demo.
            </div>
          </div>
        ) : proposalExpired ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#eaa700]/45 bg-[#fff7e0] p-3.5 text-[13px] text-[#7a4200]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              This proposal quote has expired. Close this dialog and run a fresh analysis before
              approving.
            </div>
          </div>
        ) : null}

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#f34a60]/40 bg-[#ffeeee] p-3.5 text-[13px] text-[#8e0b29]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>{actionError}</div>
          </div>
        )}

        <DialogFooter className="mt-1 gap-2.5 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-11 rounded-full border-[#dbdbdb] px-5 text-[14px] font-medium text-[#151515]"
          >
            {booking ? 'Done' : 'Cancel'}
          </Button>

          {!booking && (
            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              {!hasValidApproval ? (
                <Button
                  type="button"
                  disabled={isApproving || isBooking || proposalExpired}
                  onClick={onApprove}
                  className="cta-primary-pill h-11 px-6 text-[14px] font-semibold"
                >
                  {isApproving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Approving…
                    </>
                  ) : (
                    '1. Approve exact quote'
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={isBooking || isApproving}
                  onClick={onConfirmBook}
                  className="cta-primary-pill h-11 px-6 text-[14px] font-semibold"
                >
                  {isBooking ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Confirming simulated booking…
                    </>
                  ) : actionError ? (
                    'Retry simulated booking'
                  ) : (
                    '2. Confirm simulated booking'
                  )}
                </Button>
              )}
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
