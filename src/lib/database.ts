import type { MemberRole } from "./workspace-access-contracts";
import type { CaseStatus, CaseTransition } from "./case-status";
import type { Intake } from "./intake-contracts";
import type { CaseWorkflow } from "./workflow-contracts";
import { MongoClient } from "mongodb";
import type {
  AppUser,
  ShipmentInput,
  WorkspaceSettings,
  RunSummary,
} from "./saas-contracts";
import type {
  PublicScenario,
  Proposal,
  AgentEvent,
  Booking,
} from "./contracts";
import { ServiceError } from "./http";
export type UserDoc = AppUser & {
  _id: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  googleSub?: string;
  memberships?: { workspaceId: string; role: MemberRole }[];
};
export type SessionDoc = {
  _id: string;
  userId: string;
  workspaceId?: string;
  expiresAt: Date;
  createdAt: Date;
};
export type WorkspaceInviteDoc = {
  _id: string;
  workspaceId: string;
  email: string;
  role: MemberRole;
  tokenHash: string;
  expiresAt: Date;
};
export type WorkspaceDoc = {
  _id: string;
  settings: WorkspaceSettings;
  ownerId: string;
  createdAt: string;
};
export type ShipmentDoc = {
  _id: string;
  workspaceId: string;
  version: number;
  input: ShipmentInput;
  source: "example" | "workspace";
  status: "at_risk" | "on_time" | "booked" | "escalated" | "archived";
  createdAt: string;
  updatedAt: string;
  latestRunId: string | null;
  caseStatus?: CaseStatus;
  bookedRunId?: string;
  workflow?: CaseWorkflow;
  workflowRevision?: number;
  intakeId?: string;
};
export type RunDoc = Omit<RunSummary, "id"> & {
  _id: string;
  workspaceId: string;
  shipmentVersion: number;
  snapshot: PublicScenario;
  events: AgentEvent[];
  proposal: Proposal | null;
  booking: Booking | null;
  rejectionReason?: string;
};
export type ActivityDoc = {
  transition?: CaseTransition;
  _id: string;
  workspaceId: string;
  kind: string;
  message: string;
  entityId: string | null;
  actor: string;
  createdAt: string;
};
export type ApprovalDoc = {
  _id: string;
  workspaceId: string;
  routeId: string;
  costCents: number;
  shipmentVersion: number;
  approverId: string;
  approvedAt: string;
  expiresAt: Date;
};
export type BookingDoc = Booking & {
  _id: string;
  workspaceId: string;
  createdAt: string;
};
export type RateDoc = { _id: string; count: number; expiresAt: Date };
export type ExternalCacheDoc = {
  _id: string;
  payload: unknown;
  cachedAt: string;
  expiresAt: Date;
};
const state = globalThis as typeof globalThis & {
  rerouteMongo?: Promise<MongoClient>;
  rerouteIndexes?: Promise<void>;
};
export function storageConfigured() {
  return Boolean(process.env.MONGODB_URI?.trim());
}
export async function database() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri)
    throw new ServiceError(
      "Database is not configured. Add MONGODB_URI to .env.local; the demo workspace is still available.",
      503,
    );
  // Never select the database from a request. This connection accesses Reroute only.
  if (process.env.MONGODB_DB && process.env.MONGODB_DB !== "reroute")
    throw new ServiceError(
      "MONGODB_DB must be reroute for this application.",
      503,
    );
  if (!state.rerouteMongo)
    state.rerouteMongo = new MongoClient(uri, {
      maxPoolSize: 8,
      serverSelectionTimeoutMS: 7000,
      connectTimeoutMS: 7000,
      socketTimeoutMS: 8000,
      appName: "reroute",
    })
      .connect()
      .catch(() => {
        state.rerouteMongo = undefined;
        throw new ServiceError(
          "Cannot connect to the Reroute database. Check the connection and network access.",
          503,
        );
      });
  const client = await state.rerouteMongo;
  const db = client.db("reroute");
  const collections = {
    users: db.collection<UserDoc>("users"),
    passwordResets: db.collection<{_id:string;userId:string;expiresAt:Date;createdAt:Date}>("password_resets"),
    oauthStates: db.collection<{_id:string;nonce:string;verifier:string;next:string;expiresAt:Date;inviteEmail?:string}>("oauth_states"),
    sessions: db.collection<SessionDoc>("sessions"),
    workspaceInvites: db.collection<WorkspaceInviteDoc>("workspace_invites"),
    workspaces: db.collection<WorkspaceDoc>("workspaces"),
    shipments: db.collection<ShipmentDoc>("shipments"),
    runs: db.collection<RunDoc>("runs"),
    activity: db.collection<ActivityDoc>("activity"),
    approvals: db.collection<ApprovalDoc>("approvals"),
    bookings: db.collection<BookingDoc>("bookings"),
    rates: db.collection<RateDoc>("rate_limits"),
    externalCache: db.collection<ExternalCacheDoc>("external_cache"),
    intakes: db.collection<Intake & { _id: string; workspaceId: string }>(
      "intakes",
    ),
  };
  if (!state.rerouteIndexes)
    state.rerouteIndexes = (async () => {
      await Promise.all([
        collections.intakes.createIndex({ workspaceId: 1, updatedAt: -1 }),
        collections.workspaceInvites.createIndex({ workspaceId: 1, email: 1 }, { unique: true }),
        collections.workspaceInvites.createIndex({ tokenHash: 1 }, { unique: true }),
        collections.workspaceInvites.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        collections.users.createIndex({ workspaceId: 1 }),
        collections.users.createIndex({ "memberships.workspaceId": 1 }),
        collections.users.createIndex({ email: 1 }, { unique: true }),
        collections.users.createIndex({googleSub:1},{unique:true,sparse:true}),
        collections.passwordResets.createIndex({expiresAt:1},{expireAfterSeconds:0}),
        collections.passwordResets.createIndex({userId:1}),
        collections.oauthStates.createIndex({expiresAt:1},{expireAfterSeconds:0}),
        collections.sessions.createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0 },
        ),
        collections.sessions.createIndex({ userId: 1 }),
        collections.shipments.createIndex(
          { workspaceId: 1, "input.reference": 1 },
          { unique: true },
        ),
        collections.shipments.createIndex({ workspaceId: 1, updatedAt: -1 }),
        collections.runs.createIndex({ workspaceId: 1, createdAt: -1 }),
        collections.runs.createIndex({ workspaceId: 1, status: 1, mode: 1, submittedAt: -1, createdAt: -1 }),
        collections.activity.createIndex({ workspaceId: 1, createdAt: -1, _id: -1 }),
        collections.bookings.createIndex(
          { workspaceId: 1, runId: 1 },
          { unique: true },
        ),
        collections.rates.createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0 },
        ),
        collections.externalCache.createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0 },
        ),
      ]);
    })().catch((error) => {
      state.rerouteIndexes = undefined;
      throw error;
    });
  await state.rerouteIndexes;
  return { client, db, ...collections };
}
export async function closeDatabase() {
  if (state.rerouteMongo) await (await state.rerouteMongo).close();
  state.rerouteMongo = undefined;
  state.rerouteIndexes = undefined;
}
