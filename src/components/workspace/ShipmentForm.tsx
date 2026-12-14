"use client";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { LocationAutocompleteInput } from "./LocationAutocompleteInput";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import {
  computeHoldPenaltyCents,
  formatCentsExact,
  formatDollarsInputFromCents,
  parseDollarsToCents,
} from "@/frontend/format";
import {
  ApiError,
  createShipment,
  fetchShipment,
  updateShipment,
} from "@/frontend/saas-api";
import {
  shipmentInputSchema,
  type ShipmentInput,
  type ShipmentView,
} from "@/lib/saas-contracts";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { Button } from "@/components/ui/button";

type RouteDraft = {
  key: string;
  id: string;
  carrier: string;
  mode: "air" | "sea" | "rail" | "road";
  priceUsd: string;
  etaDays: string;
};

type FormDraft = {
  reference: string;
  customerName: string;
  origin: string;
  destination: string;
  cargoValueUsd: string;
  deadlineDays: string;
  currentEtaDays: string;
  customerTier: "standard" | "priority";
  penaltyPerDayUsd: string;
  budgetCapUsd: string;
  disruptionSummary: string;
  carrierNote: string;
  routes: RouteDraft[];
};

function makeDraftFromShipment(shipment: ShipmentView): FormDraft {
  return {
    reference: shipment.reference,
    customerName: shipment.customerName,
    origin: shipment.origin,
    destination: shipment.destination,
    cargoValueUsd: formatDollarsInputFromCents(shipment.cargoValueCents),
    deadlineDays: String(shipment.deadlineDays),
    currentEtaDays: String(shipment.currentEtaDays),
    customerTier: shipment.customerTier,
    penaltyPerDayUsd: formatDollarsInputFromCents(shipment.penaltyPerDayCents),
    budgetCapUsd: formatDollarsInputFromCents(shipment.budgetCapCents),
    disruptionSummary: shipment.disruptionSummary,
    carrierNote: shipment.carrierNote,
    routes: shipment.routes.map((route, idx) => ({
      key: `${route.id}-${idx}`,
      id: route.id,
      carrier: route.carrier,
      mode: route.mode,
      priceUsd: formatDollarsInputFromCents(route.priceCents),
      etaDays: String(route.etaDays),
    })),
  };
}

function makeBlankDraft(
  defaultBudgetCents: number,
  defaultPenaltyCents: number,
): FormDraft {
  return {
    reference: "",
    customerName: "",
    origin: "",
    destination: "",
    cargoValueUsd: "45000",
    deadlineDays: "5",
    currentEtaDays: "9",
    customerTier: "standard",
    penaltyPerDayUsd: formatDollarsInputFromCents(defaultPenaltyCents),
    budgetCapUsd: formatDollarsInputFromCents(defaultBudgetCents),
    disruptionSummary: "",
    carrierNote: "",
    routes: [
      {
        key: "route-0",
        id: "ALT-1",
        carrier: "",
        mode: "air",
        priceUsd: "3200",
        etaDays: "4",
      },
    ],
  };
}

export function ShipmentForm({
  mode,
  shipmentId,
}: {
  mode: "create" | "edit";
  shipmentId?: string;
}) {
  const router = useRouter();
  const { data, isDemo, isViewer, reload } = useWorkspace();

  const [loadedShipment, setLoadedShipment] =
    React.useState<ShipmentView | null>(null);
  const [loadingInitial, setLoadingInitial] = React.useState(mode === "edit");
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const defaultBudgetCents = data?.settings.defaultBudgetCents ?? 450000;
  const defaultPenaltyCents = data?.settings.defaultPenaltyCents ?? 150000;

  const [draft, setDraft] = React.useState<FormDraft>(() =>
    makeBlankDraft(defaultBudgetCents, defaultPenaltyCents),
  );
  const [userEditedDefaults, setUserEditedDefaults] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [conflictDetected, setConflictDetected] = React.useState(false);

  const loadExisting = React.useCallback(
    async (signal?: AbortSignal) => {
      if (mode !== "edit" || !shipmentId) return;
      setLoadingInitial(true);
      setLoadError(null);
      setConflictDetected(false);
      try {
        const shipment = await fetchShipment(shipmentId, signal);
        if (signal?.aborted) return;
        setLoadedShipment(shipment);
        setDraft(makeDraftFromShipment(shipment));
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(
          err instanceof Error ? err.message : "Unable to load shipment.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoadingInitial(false);
        }
      }
    },
    [mode, shipmentId],
  );

  React.useEffect(() => {
    if (mode !== "edit" || !shipmentId) return;
    const controller = new AbortController();
    void fetchShipment(shipmentId, controller.signal)
      .then((shipment) => {
        if (controller.signal.aborted) return;
        setLoadedShipment(shipment);
        setDraft(makeDraftFromShipment(shipment));
        setLoadError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLoadError(
          err instanceof Error ? err.message : "Unable to load shipment.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingInitial(false);
        }
      });
    return () => controller.abort();
  }, [mode, shipmentId]);

  const settings = data?.settings;
  const effectiveDraft: FormDraft =
    mode === "create" && settings && !userEditedDefaults
      ? {
          ...draft,
          budgetCapUsd: formatDollarsInputFromCents(
            settings.defaultBudgetCents,
          ),
          penaltyPerDayUsd: formatDollarsInputFromCents(
            settings.defaultPenaltyCents,
          ),
        }
      : draft;

  function updateDraft(updater: (prev: FormDraft) => FormDraft) {
    setUserEditedDefaults(true);
    setDraft((prev) => {
      const base =
        mode === "create" && settings && !userEditedDefaults
          ? {
              ...prev,
              budgetCapUsd: formatDollarsInputFromCents(
                settings.defaultBudgetCents,
              ),
              penaltyPerDayUsd: formatDollarsInputFromCents(
                settings.defaultPenaltyCents,
              ),
            }
          : prev;
      return updater(base);
    });
  }

  function updateRoute(index: number, patch: Partial<RouteDraft>) {
    updateDraft((prev) => ({
      ...prev,
      routes: prev.routes.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    }));
  }

  function addRoute() {
    updateDraft((prev) => {
      if (prev.routes.length >= 8) return prev;
      const nextNum = prev.routes.length + 1;
      return {
        ...prev,
        routes: [
          ...prev.routes,
          {
            key: `route-${Date.now()}-${nextNum}`,
            id: `ALT-${nextNum}`,
            carrier: "",
            mode: "road",
            priceUsd: "2000",
            etaDays: "6",
          },
        ],
      };
    });
  }

  function removeRoute(index: number) {
    updateDraft((prev) => {
      if (prev.routes.length <= 1) return prev;
      return {
        ...prev,
        routes: prev.routes.filter((_, i) => i !== index),
      };
    });
  }

  function buildValidatedPayload(): {
    payload?: ShipmentInput;
    errorMessage?: string;
  } {
    const cargoValueCents = parseDollarsToCents(effectiveDraft.cargoValueUsd);
    if (cargoValueCents === null) {
      return {
        errorMessage:
          "Cargo value must be a valid USD amount between $0 and $1,000,000.",
      };
    }

    const penaltyPerDayCents = parseDollarsToCents(
      effectiveDraft.penaltyPerDayUsd,
    );
    if (penaltyPerDayCents === null) {
      return {
        errorMessage:
          "Daily SLA penalty must be a valid USD amount between $0 and $1,000,000.",
      };
    }

    const budgetCapCents = parseDollarsToCents(effectiveDraft.budgetCapUsd);
    if (budgetCapCents === null) {
      return {
        errorMessage:
          "Reroute budget cap must be a valid USD amount between $0 and $1,000,000.",
      };
    }

    const deadlineDays = Number.parseInt(effectiveDraft.deadlineDays, 10);
    const currentEtaDays = Number.parseInt(effectiveDraft.currentEtaDays, 10);
    if (
      !Number.isInteger(deadlineDays) ||
      deadlineDays < 0 ||
      deadlineDays > 60
    ) {
      return {
        errorMessage: "SLA deadline must be a whole number from 0 to 60 days.",
      };
    }
    if (
      !Number.isInteger(currentEtaDays) ||
      currentEtaDays < 0 ||
      currentEtaDays > 60
    ) {
      return {
        errorMessage: "Current ETA must be a whole number from 0 to 60 days.",
      };
    }

    const parsedRoutes: ShipmentInput["routes"] = [];
    for (let i = 0; i < effectiveDraft.routes.length; i++) {
      const r = effectiveDraft.routes[i];
      const priceCents = parseDollarsToCents(r.priceUsd);
      if (priceCents === null) {
        return {
          errorMessage: `Route ${i + 1}: price must be a valid USD amount between $0 and $1,000,000.`,
        };
      }
      const etaDays = Number.parseInt(r.etaDays, 10);
      if (!Number.isInteger(etaDays) || etaDays < 0 || etaDays > 60) {
        return {
          errorMessage: `Route ${i + 1}: ETA must be a whole number from 0 to 60 days.`,
        };
      }
      parsedRoutes.push({
        id: r.id.trim(),
        carrier: r.carrier.trim(),
        mode: r.mode,
        priceCents,
        etaDays,
      });
    }

    const candidate = {
      reference: effectiveDraft.reference.trim(),
      customerName: effectiveDraft.customerName.trim(),
      origin: effectiveDraft.origin.trim(),
      destination: effectiveDraft.destination.trim(),
      cargoValueCents,
      deadlineDays,
      currentEtaDays,
      customerTier: effectiveDraft.customerTier,
      penaltyPerDayCents,
      ...(loadedShipment?.penaltyCapCents === undefined ? {} : { penaltyCapCents: loadedShipment.penaltyCapCents }),
      ...(loadedShipment?.carrier ? { carrier: loadedShipment.carrier } : {}),
      budgetCapCents,
      disruptionSummary: effectiveDraft.disruptionSummary.trim(),
      carrierNote: effectiveDraft.carrierNote,
      routes: parsedRoutes,
    };

    const result = shipmentInputSchema.safeParse(candidate);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const pathLabel =
        firstIssue && firstIssue.path.length > 0
          ? `${firstIssue.path.join(".")}: `
          : "";
      return {
        errorMessage: `${pathLabel}${firstIssue?.message ?? "Check form fields and try again."}`,
      };
    }

    return { payload: result.data };
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitError(null);
    setConflictDetected(false);

    const { payload, errorMessage } = buildValidatedPayload();
    if (!payload) {
      setSubmitError(errorMessage ?? "Invalid shipment input.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        const created = await createShipment(payload);
        toast.success("Recovery case created.");
        await reload();
        router.push(`/cases/${encodeURIComponent(created.id)}`);
      } else if (shipmentId && loadedShipment) {
        const updated = await updateShipment(shipmentId, {
          ...payload,
          expectedVersion: loadedShipment.version,
        });
        toast.success("Shipment facts saved.");
        await reload();
        router.push(`/cases/${encodeURIComponent(updated.id)}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setConflictDetected(true);
      }
      const message = err instanceof Error ? err.message : "Unable to save shipment.";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  // Deterministic preview calculation for UI guidance only
  const previewPenaltyCents = React.useMemo(() => {
    const deadline = Number.parseInt(effectiveDraft.deadlineDays, 10);
    const eta = Number.parseInt(effectiveDraft.currentEtaDays, 10);
    const penalty = parseDollarsToCents(effectiveDraft.penaltyPerDayUsd);
    if (
      !Number.isInteger(deadline) ||
      !Number.isInteger(eta) ||
      penalty === null
    ) {
      return null;
    }
    return computeHoldPenaltyCents(eta, deadline, penalty);
  }, [
    effectiveDraft.currentEtaDays,
    effectiveDraft.deadlineDays,
    effectiveDraft.penaltyPerDayUsd,
  ]);

  if (isDemo) {
    return (
      <div className="space-y-5">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to shipments
        </Link>

        <div className="rounded-[16px] border border-[#bba7bc]/40 bg-[#f4ede4] p-6">
          <h1 className="font-sora text-[22px] text-[#1d1d1d]">
            Sign in required to save shipments
          </h1>
          <p className="mt-2 max-w-[540px] text-[14px] leading-[1.6] text-[#696969]">
            Creating or editing private shipments requires an authenticated
            workspace account. Demo mode only displays six read-only example
            scenarios.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`/login?next=${encodeURIComponent(
                mode === "edit" && shipmentId
                  ? `/shipments/${encodeURIComponent(shipmentId)}/edit`
                  : "/shipments/new",
              )}`}
              className="inline-flex h-10 items-center rounded-full bg-[#111111] px-5 text-[14px] font-semibold text-white hover:bg-black"
            >
              Sign in
            </Link>
            <Link
              href="/cases"
              className="inline-flex h-10 items-center rounded-full border border-[#696969]/30 bg-white px-5 text-[14px] font-medium text-[#1d1d1d]"
            >
              Return to demo shipments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isViewer) {
    return (
      <div className="space-y-5">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to shipments
        </Link>
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-6">
          <h1 className="font-sora text-[20px] text-[#1d1d1d]">
            Viewer role is read-only
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            Your workspace role does not allow creating or editing shipments.
          </p>
        </div>
      </div>
    );
  }

  if (loadingInitial) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-[16px] border border-[#efebef] bg-white text-[14px] text-[#696969]">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
        Loading shipment record…
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#cc4117]/40 bg-[#fff1ec] p-6 text-[14px] text-[#a93210]"
      >
        <div>
          <p className="font-semibold">Unable to load shipment for editing</p>
          <p className="mt-1">{loadError}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void loadExisting()}
          className="h-10 rounded-full border-[#a93210]/30 bg-white px-4 text-[#a93210]"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  if (
    mode === "edit" &&
    loadedShipment &&
    (loadedShipment.source === "example" ||
      loadedShipment.status === "archived")
  ) {
    return (
      <div className="space-y-4">
        <Link
          href={`/cases/${encodeURIComponent(loadedShipment.id)}`}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to shipment case
        </Link>
        <div className="rounded-[16px] border border-[#e6e6e6] bg-[#fcfafc] p-6">
          <h1 className="font-sora text-[20px] text-[#1d1d1d]">
            This shipment cannot be edited
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            {loadedShipment.source === "example"
              ? "Imported record scenarios are read-only."
              : "Archived shipments are locked and cannot be modified or analyzed."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#efebef] pb-5">
        <div>
          <Link
            href={
              mode === "edit" && shipmentId
                ? `/cases/${encodeURIComponent(shipmentId)}`
                : "/shipments"
            }
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {mode === "edit" ? "Back to shipment case" : "Back to shipments"}
          </Link>
          <h1 className="mt-2 font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            {mode === "edit"
              ? `Edit shipment ${loadedShipment?.reference ?? ""}`
              : "New shipment recovery case"}
          </h1>
          <p className="mt-1 text-[14px] text-[#696969]">
            {mode === "edit"
              ? "Save corrections, then verify the updated facts in the case. Older proposals expire when shipment facts change."
              : "Enter the shipment details and at least one alternate carrier quote. Then review and verify the saved facts before comparing routes."}
          </p>
        </div>

        {mode === "edit" && loadedShipment && (
          <span className="rounded-[8px] border border-[#e6e6e6] bg-[#f7f3f8] px-3 py-1 font-mono text-[12px] font-semibold text-[#1d1d1d]">
            Version v{loadedShipment.version}
          </span>
        )}
      </div>

      {conflictDetected && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#bba7bc]/50 bg-[#f4ede4] p-4 text-[14px] text-[#696969]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <strong className="font-semibold text-[#1d1d1d]">
                Shipment changed while you were editing
              </strong>{" "}
              This shipment was modified after you opened it. Reload the latest
              version and review your changes before saving.
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadExisting()}
            className="h-9 rounded-full border-[#696969]/30 bg-white px-4 text-[#1d1d1d]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Reload latest shipment
          </Button>
        </div>
      )}

      {submitError && !conflictDetected && (
        <div
          role="alert"
          tabIndex={-1}
          ref={(element) => { element?.focus(); }}
          className="scroll-mt-24 rounded-[12px] border border-[#cc4117]/40 bg-[#fff1ec] px-4 py-3 text-[14px] font-medium text-[#a93210]"
        >
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Core Shipment & Lane */}
        <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-5 sm:p-6">
          <h2 className="font-sora text-[17px] text-[#1d1d1d]">
            Shipment &amp; lane details
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="ship-ref"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Shipment reference
              </label>
              <Input
                id="ship-ref"
                type="text"
                required
                minLength={2}
                maxLength={60}
                placeholder="SHP-2026-401"
                value={effectiveDraft.reference}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, reference: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-customer"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Customer name
              </label>
              <Input
                id="ship-customer"
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="Nordic Precision Components"
                value={effectiveDraft.customerName}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, customerName: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-tier"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Customer tier
              </label>
              <NativeSelect
                id="ship-tier"
                value={effectiveDraft.customerTier}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    customerTier: e.target.value as "standard" | "priority",
                  }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              >
                <option value="standard">
                  Standard (ties prefer lower cost)
                </option>
                <option value="priority">
                  Priority (ties prefer faster ETA)
                </option>
              </NativeSelect>
            </div>

            <div>
              <label
                htmlFor="ship-origin"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Origin
              </label>
              <LocationAutocompleteInput
                id="ship-origin"
                placeholder="JNPT (Nhava Sheva) or Rotterdam"
                value={effectiveDraft.origin}
                onChange={(next) =>
                  updateDraft((p) => ({ ...p, origin: next }))
                }
              />
            </div>

            <div>
              <label
                htmlFor="ship-destination"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Destination
              </label>
              <LocationAutocompleteInput
                id="ship-destination"
                placeholder="Bengaluru or Munich"
                value={effectiveDraft.destination}
                onChange={(next) =>
                  updateDraft((p) => ({ ...p, destination: next }))
                }
              />
            </div>

            <div>
              <label
                htmlFor="ship-cargo"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Cargo value (USD)
              </label>
              <Input
                id="ship-cargo"
                type="text"
                inputMode="decimal"
                required
                placeholder="45000"
                value={effectiveDraft.cargoValueUsd}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, cargoValueUsd: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Schedule & SLA Contract */}
        <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sora text-[17px] text-[#1d1d1d]">
              Schedule &amp; SLA contract (USD)
            </h2>
            {previewPenaltyCents !== null && (
              <span className="rounded-[8px] border border-[#e6e6e6] bg-[#f7f3f8] px-3 py-1 font-mono text-[12px] font-semibold text-[#1d1d1d]">
                Hold baseline penalty: {formatCentsExact(previewPenaltyCents)}
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="ship-deadline"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                SLA deadline (days from now)
              </label>
              <Input
                id="ship-deadline"
                type="number"
                min={0}
                max={60}
                step={1}
                required
                value={effectiveDraft.deadlineDays}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, deadlineDays: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-eta"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Current ETA (days from now)
              </label>
              <Input
                id="ship-eta"
                type="number"
                min={0}
                max={60}
                step={1}
                required
                value={effectiveDraft.currentEtaDays}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, currentEtaDays: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-penalty"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Daily late penalty (USD/day)
              </label>
              <Input
                id="ship-penalty"
                type="text"
                inputMode="decimal"
                required
                placeholder="1500"
                value={effectiveDraft.penaltyPerDayUsd}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    penaltyPerDayUsd: e.target.value,
                  }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-budget"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Reroute budget cap (USD)
              </label>
              <Input
                id="ship-budget"
                type="text"
                inputMode="decimal"
                required
                placeholder="4500"
                value={effectiveDraft.budgetCapUsd}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, budgetCapUsd: e.target.value }))
                }
                className="h-10 w-full rounded-[12px] border border-[#d8d0d9] bg-white px-3.5 font-mono text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label
                htmlFor="ship-disruption"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Disruption summary
              </label>
              <Textarea
                id="ship-disruption"
                rows={3}
                required
                minLength={5}
                maxLength={1200}
                placeholder="Port congestion at transshipment hub delaying feeder vessel by 4 days."
                value={effectiveDraft.disruptionSummary}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    disruptionSummary: e.target.value,
                  }))
                }
                className="w-full rounded-[12px] border border-[#d8d0d9] bg-white p-3.5 text-[14px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ship-note"
                className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1d]"
              >
                Carrier note (untrusted external input)
              </label>
              <Textarea
                id="ship-note"
                rows={3}
                maxLength={2000}
                placeholder="Optional raw message from carrier dispatch. Treated as untrusted data by the agent."
                value={effectiveDraft.carrierNote}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, carrierNote: e.target.value }))
                }
                className="w-full rounded-[12px] border border-[#d8d0d9] bg-white p-3.5 font-mono text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Dynamic Candidate Routes (min 1, max 8) */}
        <section className="rounded-[16px] border border-[#e6e6e6] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-sora text-[17px] text-[#1d1d1d]">
                Candidate alternate routes ({effectiveDraft.routes.length}/8)
              </h2>
              <p className="text-[13px] text-[#696969]">
                Provide 1 to 8 candidate carrier quotes with unique route IDs.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={effectiveDraft.routes.length >= 8}
              onClick={addRoute}
              className="h-9 rounded-full border-[#d8d0d9] bg-white px-4 text-[13px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add route
            </Button>
          </div>

          <div className="mt-4 space-y-3">
            {effectiveDraft.routes.map((route, idx) => (
              <div
                key={route.key}
                className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#efebef] bg-[#fcfafc] p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_0.9fr_1fr_0.8fr_auto] lg:items-end"
              >
                <div>
                  <label
                    htmlFor={`route-id-${idx}`}
                    className="mb-1 block text-[12px] font-semibold text-[#1d1d1d]"
                  >
                    Route ID
                  </label>
                  <Input
                    id={`route-id-${idx}`}
                    type="text"
                    required
                    maxLength={40}
                    placeholder="AIR-EXP"
                    value={route.id}
                    onChange={(e) => updateRoute(idx, { id: e.target.value })}
                    className="h-9 w-full rounded-[10px] border border-[#d8d0d9] bg-white px-3 font-mono text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`route-carrier-${idx}`}
                    className="mb-1 block text-[12px] font-semibold text-[#1d1d1d]"
                  >
                    Carrier
                  </label>
                  <Input
                    id={`route-carrier-${idx}`}
                    type="text"
                    required
                    maxLength={80}
                    placeholder="DHL Priority Air"
                    value={route.carrier}
                    onChange={(e) =>
                      updateRoute(idx, { carrier: e.target.value })
                    }
                    className="h-9 w-full rounded-[10px] border border-[#d8d0d9] bg-white px-3 text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`route-mode-${idx}`}
                    className="mb-1 block text-[12px] font-semibold text-[#1d1d1d]"
                  >
                    Mode
                  </label>
                  <NativeSelect
                    id={`route-mode-${idx}`}
                    value={route.mode}
                    onChange={(e) =>
                      updateRoute(idx, {
                        mode: e.target.value as RouteDraft["mode"],
                      })
                    }
                    className="h-9 w-full rounded-[10px] border border-[#d8d0d9] bg-white px-2.5 text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
                  >
                    <option value="air">Air</option>
                    <option value="road">Road</option>
                    <option value="rail">Rail</option>
                    <option value="sea">Sea</option>
                  </NativeSelect>
                </div>

                <div>
                  <label
                    htmlFor={`route-price-${idx}`}
                    className="mb-1 block text-[12px] font-semibold text-[#1d1d1d]"
                  >
                    Quote (USD)
                  </label>
                  <Input
                    id={`route-price-${idx}`}
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="3800"
                    value={route.priceUsd}
                    onChange={(e) =>
                      updateRoute(idx, { priceUsd: e.target.value })
                    }
                    className="h-9 w-full rounded-[10px] border border-[#d8d0d9] bg-white px-3 font-mono text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`route-eta-${idx}`}
                    className="mb-1 block text-[12px] font-semibold text-[#1d1d1d]"
                  >
                    ETA (days)
                  </label>
                  <Input
                    id={`route-eta-${idx}`}
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    required
                    value={route.etaDays}
                    onChange={(e) =>
                      updateRoute(idx, { etaDays: e.target.value })
                    }
                    className="h-9 w-full rounded-[10px] border border-[#d8d0d9] bg-white px-3 font-mono text-[13px] text-[#1d1d1d] focus:border-[#1d1d1d] focus:outline-none"
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  disabled={effectiveDraft.routes.length <= 1}
                  onClick={() => removeRoute(idx)}
                  aria-label={`Remove route ${idx + 1}`}
                  className="h-9 rounded-[10px] border-[#d8d0d9] bg-white px-3 text-[#696969] hover:bg-[#fff1ec] hover:text-[#a93210] disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link
            href={
              mode === "edit" && shipmentId
                ? `/cases/${encodeURIComponent(shipmentId)}`
                : "/shipments"
            }
            className="inline-flex h-11 items-center rounded-full border border-[#d8d0d9] bg-white px-5 text-[14px] font-medium text-[#1d1d1d] hover:bg-[#f7f3f8]"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-full bg-[#111111] px-6 text-[14px] font-semibold text-white hover:bg-[#111111]"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" />
                {mode === "edit" ? "Save and review changes" : "Create case and review facts"}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
