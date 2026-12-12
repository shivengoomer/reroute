import { ObjectId, type ClientSession } from "mongodb";
import { database, type ShipmentDoc } from "./database";
import { canTransitionCase, type CaseStatus } from "./case-status";
import { ServiceError } from "./http";
import type { AppUser } from "./saas-contracts";

export function basicCaseStatus(shipment: ShipmentDoc): CaseStatus {
  if (shipment.caseStatus) return shipment.caseStatus;
  if (shipment.status === "booked") return "BOOKED";
  if (shipment.workflow?.closure) return "DECIDED";
  return shipment.workflow?.verifiedVersion === shipment.version ? "VERIFIED" : "DRAFT";
}

export async function withCaseTransaction<T>(work: (session: ClientSession) => Promise<T>) {
  const { client } = await database();
  return client.withSession((session) => session.withTransaction(() => work(session)));
}

type TransitionOptions = { note?: string; session?: ClientSession };

export async function transitionCase(
  caseId: string, to: CaseStatus, actor: AppUser, options: TransitionOptions = {},
): Promise<void> {
  const change = async (session: ClientSession) => {
    const db = await database();
    const filter = { _id: caseId, workspaceId: actor.workspaceId };
    const shipment = await db.shipments.findOne(filter, { session });
    if (!shipment) throw new ServiceError("Case not found.", 404);
    if (["APPROVED", "REJECTED", "BOOKED"].some((status) => status === to) && actor.role !== "manager")
      throw new ServiceError("Only a manager can approve, reject, or book a proposal.", 403);
    let from = basicCaseStatus(shipment);
    if (!shipment.caseStatus && from === "VERIFIED" && shipment.latestRunId) {
      const run = await db.runs.findOne({ _id: shipment.latestRunId, workspaceId: actor.workspaceId }, { session });
      if (run?.rejectionReason) from = "REJECTED";
      else if (run?.status === "awaiting_approval") {
        const approval = await db.approvals.findOne({ _id: run._id, workspaceId: actor.workspaceId }, { session });
        from = approval ? "APPROVED" : "PENDING_APPROVAL";
      } else if (run?.proposal) from = "DECIDED";
    }
    if (from === to && shipment.caseStatus) return;
    if (from !== to && !canTransitionCase(from, to))
      throw new ServiceError(`Case cannot move from ${from} to ${to}.`, 409);
    const timestamp = new Date().toISOString();
    const note = options.note ?? "Case updated.";
    await db.shipments.updateOne(filter, { $set: { caseStatus: to, updatedAt: timestamp } }, { session });
    await db.activity.insertOne({
      _id: new ObjectId().toHexString(), workspaceId: actor.workspaceId, kind: "case_transition",
      message: note, entityId: caseId, actor: actor.name, createdAt: timestamp,
      transition: { caseId, from: from === to ? null : from, to, actor: actor.name, timestamp, note },
    }, { session });
  };
  if (options.session) await change(options.session);
  else await withCaseTransaction(change);
}
