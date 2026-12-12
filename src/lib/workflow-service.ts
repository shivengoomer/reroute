import { transitionCase, withCaseTransaction } from "./case-lifecycle";
import { database } from "./database";
import { blankWorkflow, type WorkflowAction } from "./workflow-contracts";
import {
  assertClosure,
  assertFactsVerified,
  workflowStage,
} from "./workflow-policy";
import { getShipment, runSummary, audit } from "./operations";
import { ServiceError } from "./http";
import { workflowResponseSchema, type AppUser } from "./saas-contracts";
export async function getWorkflow(user: AppUser | null, id: string) {
  const shipment = await getShipment(id, user);
  const db = user ? await database() : null;
  const run =
    user && db
      ? await db.runs.findOne({
          _id:
            shipment.status === "booked"
              ? ((
                  await db.shipments.findOne({
                    _id: id,
                    workspaceId: user.workspaceId,
                  })
                )?.bookedRunId ??
                shipment.latestRunId ??
                "")
              : (shipment.latestRunId ?? ""),
          workspaceId: user.workspaceId,
        })
      : null;
  const stage = workflowStage(shipment, run ? runSummary(run) : null);
  const nextAction =
    stage === "ready"
      ? {
          label: "Compare routes",
          href: `/cases/${encodeURIComponent(id)}?auto=preview`,
        }
      : stage === "awaiting_approval" && run
        ? {
            label: "Review exact quote",
            href: `/cases/${encodeURIComponent(id)}?run=${encodeURIComponent(run._id)}`,
          }
        : run && ["review_decision", "verify_outcome"].includes(stage)
          ? {
              label: "Review outcome",
              href: `/runs/${encodeURIComponent(run._id)}`,
            }
          : null;
  return workflowResponseSchema.parse({
    shipment,
    stage,
    run: run
      ? {
          ...runSummary(run),
          events: run.events,
          proposal: run.proposal
            ? { ...run.proposal, proposalToken: null }
            : null,
          booking: run.booking,
        }
      : null,
    nextAction,
  });
}
export async function actOnWorkflow(
  user: AppUser,
  id: string,
  action: WorkflowAction,
) {
  const auditEntry = await withCaseTransaction(async (session) => {
  const db = await database();
  const doc = await db.shipments.findOne({
    _id: id,
    workspaceId: user.workspaceId,
  }, { session });
  if (!doc) throw new ServiceError("Shipment not found.", 404);
  if (
    doc.version !== action.expectedVersion ||
    (doc.workflowRevision ?? 0) !== action.expectedWorkflowRevision
  )
    throw new ServiceError(
      "The case changed. Reload its current facts and checkpoints.",
      409,
    );
  if (doc.status === "archived")
    throw new ServiceError("Archived cases cannot be changed.", 409);
  const w = { ...(doc.workflow ?? blankWorkflow()) };
  const now = new Date().toISOString();
  let bumpVersion = false;
  let message = "";
  if (action.action === "verify") {
    if (doc.status === "booked" || w.closure)
      throw new ServiceError(
        "This case already has a booking or closure.",
        409,
      );
    if (w.question && !w.answer)
      throw new ServiceError("Answer the open question first.", 409);
    Object.assign(w, {
      verifiedVersion: doc.version,
      verifiedAt: now,
      verifiedBy: user.id,
      verifiedByName: user.name,
    });
    message = "Shipment facts verified by a person.";
  }
  if (action.action === "ask") {
    if (doc.status === "booked" || w.closure)
      throw new ServiceError(
        "A booked or closed case cannot change its shipment facts.",
        409,
      );
    Object.assign(w, {
      question: action.question,
      answer: null,
      verifiedVersion: null,
      verifiedAt: null,
      verifiedBy: null,
      verifiedByName: null,
    });
    bumpVersion = true;
    message = `Human input requested: ${action.question}`;
  }
  if (action.action === "answer") {
    if (!w.question || w.answer || w.closure || doc.status === "booked")
      throw new ServiceError("There is no open clarification to answer.", 409);
    w.answer = action.answer;
    w.verifiedVersion = null;
    message = "Clarification answered. Facts must be verified again.";
  }
  if (action.action === "close") {
    if (w.closure) throw new ServiceError("This case is already closed. Reopen it before recording a new outcome.",409);
    if (doc.status !== "booked") assertFactsVerified(doc);
    const run = await db.runs.findOne({
      _id: doc.bookedRunId ?? doc.latestRunId ?? "",
      workspaceId: user.workspaceId,
      shipmentVersion: doc.version,
    }, { session });
    assertClosure(action.disposition, run?.booking, run);
    if (!run)
      throw new ServiceError(
        "Complete a comparison before closing the case.",
        409,
      );
    w.closure = {
      disposition: action.disposition,
      note: action.note,
      verifiedBy: user.id,
      verifiedByName: user.name,
      verifiedAt: now,
      runId: run._id,
      bookingId: run.booking?.bookingId ?? null,
    };
    message = `Case closed after human verification: ${action.disposition.replaceAll("_", " ")}. This does not assert delivery.`;
  }
  if (action.action === "reopen") {
    if (!w.closure)
      throw new ServiceError("Only a closed case can be reopened.", 409);
    w.closure = null;
    message = `Case reopened: ${action.reason}`;
  }
  if (action.action === "verify" && (!doc.caseStatus || doc.caseStatus === "DRAFT"))
    await transitionCase(id, "VERIFIED", user, { session, note: message });
  if (bumpVersion) await transitionCase(id, "DRAFT", user, { session, note: message });
  const result = await db.shipments.findOneAndUpdate(
    {
      _id: id,
      workspaceId: user.workspaceId,
      version: doc.version,
      status: doc.status,
      ...(doc.workflowRevision === undefined
        ? { workflowRevision: { $exists: false } }
        : { workflowRevision: doc.workflowRevision }),
    },
    {
      $set: { workflow: w, updatedAt: now },
      $inc: { workflowRevision: 1, ...(bumpVersion ? { version: 1 } : {}) },
    },
    { returnDocument: "after", session },
  );
  if (!result)
    throw new ServiceError(
      "The case changed during review. Reload and try again.",
      409,
    );
  if (bumpVersion)
    await db.runs.updateMany(
      {
        workspaceId: user.workspaceId,
        shipmentId: id,
        status: "awaiting_approval",
      },
      {
        $set: {
          status: "error",
          error:
            "Human clarification requested; re-verify facts and run a new analysis.",
          completedAt: now,
        },
      },
      { session },
    );
    return { message, revision: result.workflowRevision };
  });
  await audit(user, "workflow_" + action.action, auditEntry.message, id, `workflow:${id}:${auditEntry.revision}`);
  return getWorkflow(user, id);
}

/** Persist an agent's question only for its still-current case/run. No approval authority. */
export async function pauseRunForInput(user: AppUser, runId: string, question: string, events: import("./contracts").AgentEvent[], usage: {inputTokens:number;outputTokens:number}, durationMs: number) {
 const db = await database();
 const session = db.client.startSession();
 try {
  await session.withTransaction(async () => {
   const run = await db.runs.findOne({_id:runId,workspaceId:user.workspaceId,status:"running"},{session});
   if(!run || run.shipmentVersion===0) throw new ServiceError("Only a current saved case can wait for human input.",409);
   const doc = await db.shipments.findOne({_id:run.shipmentId,workspaceId:user.workspaceId,version:run.shipmentVersion,latestRunId:runId},{session});
   if(!doc || doc.status==="booked" || doc.status==="archived") throw new ServiceError("The case changed while the agent was investigating.",409);
   assertFactsVerified(doc);
   const now=new Date().toISOString();
   const workflow={...(doc.workflow??blankWorkflow()),question,answer:null,verifiedVersion:null,verifiedAt:null,verifiedBy:null,verifiedByName:null};
   await transitionCase(doc._id, "DRAFT", user, { session, note: "AI requested clarification." });
   await db.shipments.updateOne({_id:doc._id,workspaceId:user.workspaceId,version:doc.version},{$set:{workflow,updatedAt:now},$inc:{version:1,workflowRevision:1}},{session});
   await db.runs.updateOne({_id:runId,workspaceId:user.workspaceId},{$set:{status:"needs_input",events,completedAt:now,durationMs,inputTokens:usage.inputTokens,outputTokens:usage.outputTokens}},{session});
   await db.runs.updateMany({workspaceId:user.workspaceId,shipmentId:doc._id,status:"awaiting_approval"},{$set:{status:"error",error:"Human clarification required; verify facts and investigate again.",completedAt:now}},{session});
   await db.activity.updateOne({_id:`clarification:${runId}`},{$setOnInsert:{_id:`clarification:${runId}`,workspaceId:user.workspaceId,kind:"agent_clarification",message:`Agent requested human verification: ${question}`,entityId:doc._id,actor:"Reroute agent",createdAt:now}},{upsert:true,session});
  });
 } finally { await session.endSession(); }
}
