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
  alreadyApproved?: boolean;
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
  alreadyApproved = false,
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

  const hasValidApproval =
    approval !== null && approvalMatchesQuote && !approvalExpired;

  const remainingApprovalSec = hasValidApproval
    ? Math.max(0, Math.ceil((approvalExpiresMs - nowMs) / 1000))
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] rounded-[20px] border-[#e6e6e6] bg-white p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge className="rounded-md bg-[#f4ede4] text-[#696969] border border-[#bba7bc]/40 text-[12px]">
              Explicit human approval
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-[#e6e6e6] bg-[#F7F5F2] text-[#454245] text-[12px]"
            >
              Simulated booking
            </Badge>
          </div>
          <DialogTitle className="mt-2 font-sora text-[22px] text-[#1d1d1d]">
            Review exact reroute quote
          </DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.55] text-[#696969]">
            {alreadyApproved ? "The approval is saved. Continue to record the simulated booking for this quote." : "Confirm the exact route and price below to save your approval and record the simulated booking."}
          </DialogDescription>
        </DialogHeader>

        {/* Exact route / price / ETA summary */}
        <div className="rounded-[16px] border border-[#efebef] bg-[#fcfafc] p-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[14px]">
            <div>
              <dt className="text-[#696969]">Carrier</dt>
              <dd className="font-semibold text-[#1d1d1d]">{chosenOption.carrier}</dd>
            </div>
            <div>
              <dt className="text-[#696969]">Route ID · Mode</dt>
              <dd className="font-mono text-[13px] font-semibold text-[#1d1d1d]">
                {chosenOption.routeId} · {formatMode(chosenOption.mode)}
              </dd>
            </div>
            <div>
              <dt className="text-[#696969]">Exact booking cost</dt>
              <dd className="font-sora text-[18px] text-[#1d1d1d]">
                {formatCentsExact(chosenOption.bookingCostCents)}
              </dd>
            </div>
            <div>
              <dt className="text-[#696969]">Estimated arrival</dt>
              <dd className="font-sora text-[18px] text-[#111111]">
                {formatDay(chosenOption.etaDays)}
              </dd>
            </div>
            <div>
              <dt className="text-[#696969]">SLA penalty</dt>
              <dd className="font-mono text-[#454245]">
                {formatCentsExact(chosenOption.penaltyCents)}
              </dd>
            </div>
            <div>
              <dt className="text-[#696969]">Total savings vs. hold</dt>
              <dd className="font-mono font-semibold text-[#111111]">
                {formatCentsExact(proposal.savingsCents)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Mock disclaimer */}
        <div className="rounded-xl border border-[#e6e6e6] bg-[#f7f3f8] px-3.5 py-3 text-[13px] leading-[1.5] text-[#454245]">
          This records a simulated booking in Reroute. The carrier receives no booking or payment.
        </div>

        {/* Step status */}
        {booking ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#111111]/45 bg-[#F0EDE8] p-3.5 text-[14px] text-[#111111]"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-semibold">Simulated booking confirmed</div>
              <div className="mt-0.5 font-mono text-[13px]">
                Confirmation {booking.bookingId} · {booking.carrier} ({booking.routeId}) ·{' '}
                {formatCentsExact(booking.costCents)}
              </div>
            </div>
          </div>
        ) : hasValidApproval ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#111111]/40 bg-[#F0EDE8] p-3.5 text-[13px] text-[#111111]"
          >
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              Quote approved for {remainingApprovalSec}s. {isBooking ? "Recording the simulated booking…" : "You can retry the simulated booking."}
            </div>
          </div>
        ) : null}

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#cc4117]/40 bg-[#fff1ec] p-3.5 text-[13px] text-[#a93210]"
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
            className="h-11 rounded-full border-[#d8d0d9] px-5 text-[14px] font-medium text-[#1d1d1d]"
          >
            {booking ? 'Done' : 'Cancel'}
          </Button>

          {!booking && (
            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              {!hasValidApproval ? (
                <Button
                  type="button"
                  disabled={isApproving || isBooking}
                  onClick={onApprove}
                  className="cta-primary-pill h-11 px-6 text-[14px] font-semibold"
                >
                  {isApproving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Approving…
                    </>
                  ) : (
                    alreadyApproved ? "Resume simulated booking" : "Approve and simulate booking"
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
                    'Confirm simulated booking'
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
