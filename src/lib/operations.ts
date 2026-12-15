import type { ClientSession } from "mongodb";
import { compare } from "./policy";
import { basicCaseStatus, transitionCase, withCaseTransaction } from "./case-lifecycle";
import { blankWorkflow } from "./workflow-contracts";
import { assertFactsVerified } from "./workflow-policy";
import { randomUUID } from "node:crypto";
import { database, type ShipmentDoc, type RunDoc } from "./database";
import { ServiceError } from "./http";
import { getScenario, scenarios } from "@/data/scenarios";
import {
  scenarioSchema,
  type Scenario,
  type Proposal,
  type AgentEvent,
  type Booking,
} from "./contracts";
import {
  WORKSPACE_SHIPMENT_LIMIT,
  shipmentViewSchema,
  runSummarySchema,
  settingsSchema,
  type AppUser,
  type ShipmentInput,
  type ShipmentView,
  type RunSummary,
  type WorkspaceSettings,
} from "./saas-contracts";
import type { Claims } from "./security";
export const defaultSettings: WorkspaceSettings = {
  workspaceName: "Your workspace",
  operatorName: "Coordinator",
  timezone: "UTC",
  currency: "USD",
  defaultBudgetCents: 450000,
  defaultPenaltyCents: 150000,
};
export function scenarioToInput(s: Scenario): ShipmentInput {
  return {
    reference: s.shipment.id,
    customerName: "Example customer",
    origin: s.shipment.origin,
    destination: s.shipment.destination,
    cargoValueCents: Math.round(s.shipment.cargoValueUsd * 100),
    deadlineDays: s.shipment.deadlineDay,
    currentEtaDays: s.shipment.currentEtaDays,
    customerTier: s.shipment.customerTier,
    penaltyPerDayCents: Math.round(s.sla.penaltyPerDayUsd * 100),
    budgetCapCents: Math.round(s.sla.budgetCapUsd * 100),
    disruptionSummary: s.disruption.summary,
    carrierNote: s.disruption.carrierNote,
    routes: s.routes.map((r) => ({
      id: r.id,
      carrier: r.carrier,
      mode: r.mode,
      priceCents: Math.round(r.costUsd * 100),
      etaDays: r.etaDays,
    })),
  };
}
export function shipmentScenario(doc: ShipmentDoc): Scenario {
  const d = doc.input;
  return scenarioSchema.parse({
    id: doc._id,
    title: d.reference + " · " + d.customerName,
    description: d.disruptionSummary,
    shipment: {
      id: d.reference,
      origin: d.origin,
      destination: d.destination,
      cargoValueUsd: d.cargoValueCents / 100,
      deadlineDay: d.deadlineDays,
      currentEtaDays: d.currentEtaDays,
      customerTier: d.customerTier,
    },
    sla: {
      penaltyPerDayUsd: d.penaltyPerDayCents / 100,
      penaltyPerDayCents: d.penaltyPerDayCents,
      ...(d.penaltyCapCents == null ? {} : { penaltyCapCents: d.penaltyCapCents }),
      budgetCapCents: d.budgetCapCents,
      penaltyCapUsd: d.penaltyCapCents == null ? null : d.penaltyCapCents / 100,
      budgetCapUsd: d.budgetCapCents / 100,
    },
    disruption: {
      summary: d.disruptionSummary,
      delayDays: Math.max(0, d.currentEtaDays - d.deadlineDays),
      carrierNote: d.carrierNote,
    },
    routes: d.routes.map((r) => ({
      id: r.id,
      carrier: r.carrier,
      mode: r.mode,
      costUsd: r.priceCents / 100,
      costCents: r.priceCents,
      etaDays: r.etaDays,
    })),
    transientFailure: false,
  });
}
export function shipmentView(doc: ShipmentDoc): ShipmentView {
  return shipmentViewSchema.parse({
    id: doc._id,
    version: doc.version,
    ...doc.input,
    status: doc.status,
    caseStatus: basicCaseStatus(doc),
    source: doc.source,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    latestRunId: doc.latestRunId,
    workflow:
      doc.workspaceId === "demo"
        ? { ...blankWorkflow(), verifiedVersion: doc.version }
        : (doc.workflow ?? blankWorkflow()),
    workflowRevision: doc.workflowRevision ?? 0,
    intakeId: doc.intakeId ?? null,
  });
}
export function demoShipments(): ShipmentView[] {
  return scenarios.map((s) =>
    shipmentView({
      _id: s.id,
      workspaceId: "demo",
      version: 1,
      input: scenarioToInput(s),
      source: "example",
      status:
        s.shipment.currentEtaDays > s.shipment.deadlineDay
          ? "at_risk"
          : "on_time",
      createdAt: "2026-12-09T00:00:00.000Z",
      updatedAt: "2026-12-09T00:00:00.000Z",
      latestRunId: null,
    }),
  );
}
export async function audit(
  user: AppUser,
  kind: string,
  message: string,
  entityId: string | null,
  eventId: string = randomUUID(),
) {
  const { activity } = await database();
  await activity.updateOne(
    { _id: eventId },
    {
      $setOnInsert: {
        workspaceId: user.workspaceId,
        kind,
        message,
        entityId,
        actor: user.name,
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
}
export async function listShipments(user: AppUser | null) {
  if (!user) throw new ServiceError("Sign in to access your workspace.",401);
  const { shipments } = await database();
  return (
    await shipments
      .find({ workspaceId: user.workspaceId })
      .sort({ updatedAt: -1 })
      .limit(WORKSPACE_SHIPMENT_LIMIT)
      .toArray()
  ).map(shipmentView);
}
export async function listShipmentMapPage(user: AppUser, after: string | null) {
  const { shipments } = await database();
  const limit = WORKSPACE_SHIPMENT_LIMIT;
  const rows = await shipments.find({
    workspaceId: user.workspaceId,
    ...(after ? { _id: { $gt: after } } : {}),
  }).sort({ _id: 1 }).limit(limit + 1).toArray();
  const page = rows.slice(0, limit);
  return {
    shipments: page.map(shipmentView),
    nextCursor: rows.length > limit ? page[page.length - 1]._id : null,
  };
}
export async function getShipment(id: string, user: AppUser | null) {
  if(!user) throw new ServiceError("Sign in to access this case.",401);
  const { shipments } = await database();
  const doc = await shipments.findOne({
    _id: id,
    workspaceId: user.workspaceId,
  });
  if (!doc) throw new ServiceError("Shipment not found.", 404);
  return shipmentView(doc);
}
export async function createShipment(
  user: AppUser,
  input: ShipmentInput,
  source: "example" | "workspace" = "workspace",
  practiceId?: string,
) {
  const { shipments } = await database();
  const now = new Date().toISOString();
  const doc: ShipmentDoc = {
    _id: practiceId ?? randomUUID(),
    workspaceId: user.workspaceId,
    version: 1,
    input,
    source,
    status: input.currentEtaDays > input.deadlineDays ? "at_risk" : "on_time",
    createdAt: now,
    updatedAt: now,
    latestRunId: null,
  };
  let saved = doc;
  try {
    await withCaseTransaction(async (session) => {
      if (practiceId) {
        const found = await shipments.findOneAndUpdate(
          { _id: practiceId, workspaceId: user.workspaceId },
          { $setOnInsert: doc },
          { upsert: true, returnDocument: "after", includeResultMetadata: true, session },
        );
        saved = found.value ?? doc;
        if (found.lastErrorObject?.updatedExisting) return;
      } else {
        await shipments.insertOne(doc, { session });
      }
      await transitionCase(saved._id, "DRAFT", user, { session, note: "Case created." });
    });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === 11000))
      throw error;

    const existing = practiceId
      ? await shipments.findOne({ _id: practiceId, workspaceId: user.workspaceId })
      : null;
    if (!existing)
      throw new ServiceError(
        "A shipment with this reference already exists in your workspace.",
        409,
      );
    saved = existing;
  }
  await audit(
    user,
    "shipment_created",
    `Shipment ${input.reference} added.`,
    saved._id,
    practiceId ? `created-${practiceId}` : undefined,
  );
  return shipmentView(saved);
}
export async function updateShipment(
  user: AppUser,
  id: string,
  version: number,
  input?: ShipmentInput,
) {
  const result = await withCaseTransaction(async (session) => {
  const { shipments, runs } = await database();
  const current = await shipments.findOne({
    _id: id,
    workspaceId: user.workspaceId,
  }, { session });
  if (!current) throw new ServiceError("Shipment not found.", 404);
  if (current.status === "booked" || current.status === "archived")
    throw new ServiceError(
      "A confirmed shipment cannot be changed. Create a new shipment for a new operation.",
      409,
    );
  const status = input
    ? input.currentEtaDays > input.deadlineDays
      ? "at_risk"
      : "on_time"
    : "archived";
  if (current.version !== version) throw new ServiceError("The case changed. Reload and try again.", 409);
  await transitionCase(id, "DRAFT", user, { session, note: input ? "Updated facts require verification." : "Case archived." });
  const updated = await shipments.findOneAndUpdate(
    {
      _id: id,
      workspaceId: user.workspaceId,
      version,
      status: { $nin: ["booked", "archived"] },
    },
    {
      $set: {
        ...(input
          ? {
              input,
              workflow: {
                ...(current.workflow ?? blankWorkflow()),
                verifiedVersion: null,
                verifiedAt: null,
                verifiedBy: null,
                verifiedByName: null,
              },
            }
          : {}),
        status,
        updatedAt: new Date().toISOString(),
        latestRunId: null,
      },
      $inc: { version: 1, workflowRevision: 1 },
    },
    { returnDocument: "after", session },
  );
  if (!updated)
    throw new ServiceError(
      "This shipment changed in another session. Reload and review before saving.",
      409,
    );
  await runs.updateMany(
    {
      workspaceId: user.workspaceId,
      shipmentId: id,
      status: "awaiting_approval",
    },
    {
      $set: {
        status: "error",
        error: "Shipment or quote changed. Run a fresh analysis.",
        completedAt: new Date().toISOString(),
      },
    },
    { session },
  );
  return updated;
  });
  await audit(
    user,
    input ? "shipment_updated" : "shipment_archived",
    `Shipment ${result.input.reference} ${input ? "updated" : "archived"}.`,
    id,
  );
  return shipmentView(result);
}
export function runSummary(doc: Omit<RunDoc, "events" | "snapshot">): RunSummary {
  const interrupted =
    doc.status === "running" &&
    new Date(doc.createdAt).getTime() + 180000 < Date.now();
  return runSummarySchema.parse({
    id: doc._id,
    ...doc,
    quoteSummary: doc.proposal && doc.chosenRouteId ? {
      reasoning: doc.proposal.report.rationale,
      savingsCents: doc.proposal.savingsCents,
      quote: doc.proposal.options.find((option) => option.routeId === doc.chosenRouteId),
    } : undefined,
    ...(interrupted
      ? {
          status: "error",
          error: "Analysis was interrupted. Retry to start a new run.",
        }
      : {}),
  });
}
export async function listRuns(user: AppUser | null) {
  if (!user) return [];
  return (
    await (
      await database()
    ).runs
      .find({ workspaceId: user.workspaceId })
      .sort({ createdAt: -1 })
      .limit(100)
      .project<Omit<RunDoc, "events" | "snapshot">>({ events: 0, snapshot: 0 })
      .toArray()
  ).map(runSummary);
}
export async function listPendingApprovals(user: AppUser) {
  const { runs } = await database();
  const queue = await runs.find({
    workspaceId: user.workspaceId,
    mode: "live",
    status: "awaiting_approval",
  }).sort({ submittedAt: -1, createdAt: -1 }).toArray();
  return queue.map(runSummary);
}

export async function getRun(user: AppUser, id: string) {
  const doc = await (
    await database()
  ).runs.findOne({ _id: id, workspaceId: user.workspaceId });
  if (!doc) throw new ServiceError("Analysis not found.", 404);
  return doc;
}
export async function beginRun(
  user: AppUser,
  scenarioId: string,
  runId: string,
  mode: "live" | "preview",
) {
  const db = await database();
  const saved = await db.shipments.findOne({
    _id: scenarioId,
    workspaceId: user.workspaceId,
  });
  if(!saved) throw new ServiceError("Case not found.",404);
  const snapshot = shipmentScenario(saved);
  if (saved?.status === "archived" || saved?.status === "booked")
    throw new ServiceError("This shipment is archived or already booked.", 409);
  if (saved) assertFactsVerified(saved);
  const doc: RunDoc = {
    _id: runId,
    workspaceId: user.workspaceId,
    shipmentVersion: saved?.version ?? 0,
    snapshot,
    events: [],
    proposal: null,
    booking: null,
    scenarioId,
    shipmentId: saved?._id ?? scenarioId,
    shipmentReference: snapshot.shipment.id,
    title: snapshot.title,
    mode,
    status: "running",
    decision: null,
    chosenRouteId: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    durationMs: 0,
    inputTokens: 0,
    outputTokens: 0,
    error: null,
  };
  const transaction = db.client.startSession();
  try {
    await transaction.withTransaction(async () => {
      if (saved) {
        const current = await db.shipments.findOne({_id:saved._id,workspaceId:user.workspaceId,version:saved.version},{session:transaction});
        if (!current || current.status === "archived" || current.status === "booked") throw new ServiceError("The case changed. Reload before starting another investigation.",409);
        assertFactsVerified(current);
        const active = current.latestRunId ? await db.runs.findOne({
          _id: current.latestRunId, workspaceId: user.workspaceId, status: { $in: ["running", "awaiting_approval"] },
        }, { session: transaction }) : null;
        if (active?.status === "awaiting_approval") {
          throw new ServiceError("A proposal is already in manager review. Resolve it or update the case facts before starting another investigation.", 409);
        }
        if (active && Date.parse(active.createdAt) > Date.now()-130000) throw new ServiceError("An investigation is already running for this case. Wait for it to finish or stop it in the active case tab.",409);
        if(active) await db.runs.updateOne({_id:active._id,workspaceId:user.workspaceId},{$set:{status:"error",error:"Investigation timed out before completion.",completedAt:new Date().toISOString()}},{session:transaction});
        await db.shipments.updateOne({_id:saved._id,workspaceId:user.workspaceId,version:saved.version},{$set:{latestRunId:runId}},{session:transaction});
      }
      await db.runs.insertOne(doc,{session:transaction});
    });
  } finally { await transaction.endSession(); }

  await audit(
    user,
    "analysis_started",
    `${mode === "preview" ? "Sample comparison" : "Live analysis"} started for ${snapshot.shipment.id}.`,
    runId,
  );
  return doc;
}
export async function finishRun(
  user: AppUser,
  runId: string,
  result: {
    proposal?: Proposal;
    events?: AgentEvent[];
    error?: string;
    cancelled?: boolean;
  },
) {
  const db = await database();
  const status = await withCaseTransaction(async (session) => {
  let caseId: string | undefined;
  if (result.proposal) {
    const run = await db.runs.findOne({_id:runId,workspaceId:user.workspaceId}, { session });
    if (!run || run.status !== "running") throw new ServiceError("This investigation is no longer active.",409);
    if (run.shipmentVersion > 0) {
      const shipment = await db.shipments.findOne({_id:run.shipmentId,workspaceId:user.workspaceId,version:run.shipmentVersion,latestRunId:runId}, { session });
      if(!shipment || shipment.status === "booked" || shipment.status === "archived") throw new ServiceError("The case changed while the investigation was running. Verify the current facts and try again.",409);
      assertFactsVerified(shipment);
      caseId = shipment._id;
    }
  }
  const proposal = result.proposal
    ? { ...result.proposal, proposalToken: null }
    : null;
  const status = result.cancelled
    ? "cancelled"
    : result.error
      ? "error"
      : proposal
        ? proposal.runId.startsWith("preview-")
          ? "completed"
          : proposal.report.decision === "recommend_reroute"
            ? "completed"
            : proposal.report.decision
        : "error";
  if (caseId) {
    await transitionCase(caseId, "ANALYZED", user, { session, note: "Cost comparison completed." });
    await transitionCase(caseId, "DECIDED", user, { session, note: "Recommendation recorded." });
  }
  const updatedRun = await db.runs.updateOne(
    { _id: runId, workspaceId: user.workspaceId, status: "running" },
    {
      $set: {
        status,
        proposal,
        events: (result.events ?? [])
          .slice(-80)
          .map((event) => {
            const entry = { ...event };
            delete entry.proposal;
            return entry;
          }),
        completedAt: new Date().toISOString(),
        decision: proposal?.report.decision ?? null,
        chosenRouteId: proposal?.report.chosenRouteId ?? null,
        durationMs: proposal?.durationMs ?? 0,
        inputTokens: proposal?.usage.inputTokens ?? 0,
        outputTokens: proposal?.usage.outputTokens ?? 0,
        error: result.error ?? null,
      },
    },
    { session },
  );
  return updatedRun.modifiedCount ? status : null;
  });
  if (!status) return;
  await audit(
    user,
    "analysis_" + status,
    `Analysis ${status.replaceAll("_", " ")}.`,
    runId,
  );
}
export async function submitProposal(user: AppUser, id: string) {
  const db = await database();
  return withCaseTransaction(async (session) => {
    const filter = { _id: id, workspaceId: user.workspaceId };
    const run = await db.runs.findOne(filter, { session });
    if (!run) throw new ServiceError("Review not found.", 404);
    const alreadySubmitted = run.status === "awaiting_approval";
    if ((!alreadySubmitted && run.status !== "completed") || run.mode !== "live" || !run.proposal?.report.chosenRouteId || run.decision !== "recommend_reroute") {
      throw new ServiceError("Only a completed reroute review can be submitted.", 409);
    }
    const shipment = await db.shipments.findOne({
      _id: run.shipmentId, workspaceId: user.workspaceId, latestRunId: id, version: run.shipmentVersion,
      status: { $nin: ["booked", "archived"] },
    }, { session });
    if (!shipment) throw new ServiceError("The case or quote changed. Review it again.", 409);
    assertFactsVerified(shipment);
    const chosen = compare(shipmentScenario(shipment)).chosen;
    const savedQuote = run.proposal.options.find(({ routeId }) => routeId === run.proposal?.report.chosenRouteId);
    if (!chosen || !savedQuote || chosen.routeId !== savedQuote.routeId || chosen.bookingCostCents !== savedQuote.bookingCostCents)
      throw new ServiceError("The recommended quote is no longer eligible.", 409);
    if (alreadySubmitted) return;
    await transitionCase(shipment._id, "PENDING_APPROVAL", user, { session, note: "Submitted the exact quote for manager review." });
    await db.runs.updateOne(filter, {
      $set: { status: "awaiting_approval", submittedAt: new Date().toISOString(), submittedBy: user.name },
    }, { session });
  });
}

export async function resolveRunScenario(
  capability: Claims,
): Promise<Scenario> {
  if (capability.workspaceId === "demo")
    return getScenario(capability.scenarioId);
  const doc = await (
    await database()
  ).runs.findOne({
    _id: capability.runId,
    workspaceId: capability.workspaceId,
    scenarioId: capability.scenarioId,
  });
  if (!doc)
    throw new ServiceError(
      "Run capability does not match a workspace analysis.",
      403,
    );
  return scenarioSchema.parse(doc.snapshot);
}
export async function assertRunCurrent(user: AppUser, doc: RunDoc, session?: ClientSession) {
  if (doc.workspaceId !== user.workspaceId)
    throw new ServiceError("Analysis not found.", 404);
  if (doc.mode !== "live")
    throw new ServiceError("Sample comparisons cannot be booked.", 403);
  if (!["awaiting_approval", "booked"].includes(doc.status))
    throw new ServiceError(
      "This analysis is no longer awaiting approval.",
      409,
    );
  if (doc.shipmentVersion > 0) {
    const shipment = await (
      await database()
    ).shipments.findOne({ _id: doc.shipmentId, workspaceId: user.workspaceId }, { session });
    if (
      !shipment ||
      shipment.version !== doc.shipmentVersion ||
      shipment.latestRunId !== doc._id ||
      shipment.status === "archived" ||
      (shipment.status === "booked" && shipment.bookedRunId !== doc._id)
    )
      throw new ServiceError(
        "The shipment or quote changed. Run a new analysis.",
        409,
      );
    if (shipment.status !== "booked") assertFactsVerified(shipment);
  }
}
export async function recordBooking(
  user: AppUser,
  doc: RunDoc,
  booking: Booking,
) {
  const db = await database();
  // The carrier is a deterministic mock. Only the transaction below records a
  // consequence; quote edits, rejection and concurrent bookings cannot interleave.
  for (let attempt = 0; attempt < 3; attempt++) {
    const session = db.client.startSession();
    try {
      session.startTransaction({
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        maxCommitTimeMS: 5000,
      });
      const options = { session, maxTimeMS: 3000 };
      const current = await db.runs.findOne(
        { _id: doc._id, workspaceId: user.workspaceId },
        options,
      );
      if (!current) throw new ServiceError("Analysis not found.", 404);
      if (current.booking) {
        if (current.booking.bookingId !== booking.bookingId)
          throw new ServiceError(
            "A different booking already exists for this run.",
            409,
          );
        await session.abortTransaction();
        return;
      }
      if (current.status !== "awaiting_approval" || current.mode !== "live")
        throw new ServiceError(
          "This proposal is no longer awaiting approval.",
          409,
        );
      const approval = await db.approvals.findOne(
        {
          _id: doc._id,
          workspaceId: user.workspaceId,
          routeId: booking.routeId,
          costCents: booking.costCents,
          shipmentVersion: doc.shipmentVersion,
          expiresAt: { $gt: new Date() },
        },
        options,
      );
      if (!approval)
        throw new ServiceError("A current explicit approval is required.", 403);
      if (doc.shipmentVersion > 0) {
        await transitionCase(doc.shipmentId, "BOOKED", user, { session, note: `Simulated booking ${booking.bookingId} confirmed.` });
        const updated = await db.shipments.updateOne(
          {
            _id: doc.shipmentId,
            workspaceId: user.workspaceId,
            version: doc.shipmentVersion,
            status: { $nin: ["archived", "booked"] },
          },
          {
            $set: {
              status: "booked",
              bookedRunId: doc._id,
              updatedAt: new Date().toISOString(),
            },
          },
          options,
        );
        if (updated.modifiedCount !== 1)
          throw new ServiceError(
            "The shipment changed or was already booked. Run a fresh analysis.",
            409,
          );
      }
      await db.bookings.updateOne(
        { _id: booking.bookingId },
        {
          $setOnInsert: {
            ...booking,
            workspaceId: user.workspaceId,
            createdAt: new Date().toISOString(),
          },
        },
        { ...options, upsert: true },
      );
      await db.runs.updateOne(
        {
          _id: doc._id,
          workspaceId: user.workspaceId,
          status: "awaiting_approval",
        },
        { $set: { status: "booked", booking } },
        options,
      );
      await db.activity.updateOne(
        { _id: `booking:${booking.bookingId}` },
        {
          $setOnInsert: {
            workspaceId: user.workspaceId,
            kind: "booking_confirmed",
            message: `Simulated booking ${booking.bookingId} confirmed.`,
            entityId: doc._id,
            actor: user.name,
            createdAt: new Date().toISOString(),
          },
        },
        { ...options, upsert: true },
      );
      await session.commitTransaction();
      return;
    } catch (error) {
      if (session.inTransaction())
        await session.abortTransaction().catch(() => undefined);
      const retryable =
        error instanceof Error &&
        (("code" in error && error.code === 112) ||
          ("hasErrorLabel" in error &&
            typeof error.hasErrorLabel === "function" &&
            (error.hasErrorLabel("TransientTransactionError") ||
              error.hasErrorLabel("UnknownTransactionCommitResult"))));
      if (attempt < 2 && retryable) {
        await new Promise<void>((resolve) =>
          setTimeout(
            resolve,
            60 * (attempt + 1) + Math.floor(Math.random() * 40),
          ),
        );
        continue;
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }
  throw new ServiceError(
    "The booking could not be saved safely. Please retry the same approved quote.",
    503,
  );
}
export async function getSettings(user: AppUser | null) {
  if (!user) return defaultSettings;
  const doc = await (
    await database()
  ).workspaces.findOne({ _id: user.workspaceId });
  if (!doc) throw new ServiceError("Workspace not found.", 404);
  return settingsSchema.parse({ ...doc.settings, operatorName: user.name });
}
