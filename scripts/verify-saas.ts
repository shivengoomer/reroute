import { practiceCases } from "../src/data/practice-cases";
import { proposalSchema } from "../src/lib/contracts";
import {issuePasswordReset} from "../src/lib/password-recovery";
import { pauseRunForInput } from "../src/lib/workflow-service";
import { connectTools } from "../src/lib/mcp-client";
import { INTAKE_EXAMPLE, intakeSchema } from "../src/lib/intake-contracts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { database, closeDatabase } from "../src/lib/database";
import { scenarioToInput, beginRun, finishRun } from "../src/lib/operations";
import { getScenario } from "../src/data/scenarios";
import { buildPreview } from "../src/lib/preview";
import { claims, sign, verify } from "../src/lib/security";
import {
  userSchema,
  shipmentViewSchema,
  runDetailSchema,
  workspaceResponseSchema,
  workflowResponseSchema,
} from "../src/lib/saas-contracts";
import { z } from "zod";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const origin = process.env.EVAL_URL ?? "http://localhost:3210";
const owners: string[] = [];
function fixturePdf(source: string) {
  const content =
    "BT\n/F1 9 Tf\n40 760 Td\n12 TL\n" +
    source
      .split("\n")
      .map(
        (line) =>
          "(" +
          line
            .replaceAll("\\", "\\\\")
            .replaceAll("(", "\\(")
            .replaceAll(")", "\\)") +
          ") Tj\nT*",
      )
      .join("\n") +
    "\nET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
      .join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf));
}
function browser() {
  const cookies = new Map<string, string>();
  return {
    cookies,
    async call(
      path: string,
      body?: unknown,
      method = body === undefined ? "GET" : "POST",
    ) {
      const response = await fetch(origin + path, {
        method,
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
          Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join(";"),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      for (const item of response.headers.getSetCookie()) {
        const [key, ...parts] = item.split(";")[0].split("=");
        cookies.set(key, parts.join("="));
      }
      const data: unknown = await response.json();
      return { response, data };
    },
  };
}
async function main() {
  const guest = browser();
  const result = await guest.call("/api/workspace");
  assert.equal(result.response.status,401,"anonymous workspace access is disabled");
  for(const path of ["/api/scenarios","/api/shipments","/api/runs","/api/activity","/api/settings","/api/checks"]){assert.equal((await guest.call(path)).response.status,401,path);}
  const a = browser(),
    b = browser();
  const suffix = randomUUID().slice(0, 8),
    password = "Reroute-integration-" + randomUUID();
  const register = async (client: ReturnType<typeof browser>, name: string) => {
    const r = await client.call("/api/auth/register", {
      name,
      email: `test-${name.toLowerCase()}-${suffix}@reroute.test`,
      password,
      workspaceName: `Integration ${suffix} ${name}`,
    });
    assert.equal(r.response.status, 201, JSON.stringify(r.data));
    const user = z.object({ user: userSchema }).parse(r.data).user;
    owners.push(user.workspaceId);
    return user;
  };
  const userA = await register(a, "Alpha");
  await register(b, "Bravo");
  const emptyWorkspace=workspaceResponseSchema.parse((await a.call("/api/workspace")).data);
  assert.equal(emptyWorkspace.shipments.length,0);
  assert.equal(z.object({scenarios:z.array(z.unknown())}).parse((await a.call("/api/scenarios")).data).scenarios.length,0);
  assert.equal((await a.call("/api/shipments",{exampleId:"express"})).response.status,400);

  const loadPractice = async () => {
    const result = await a.call("/api/shipments/practice", {});
    assert.equal(result.response.status, 200);
    return z.object({ cases: z.array(shipmentViewSchema) }).parse(result.data).cases;
  };
  assert.equal((await guest.call("/api/shipments/practice", {})).response.status, 401);
  const [firstPractice, repeatedPractice] = await Promise.all([loadPractice(), loadPractice()]);
  assert.equal(firstPractice.length, practiceCases.length);
  assert.deepEqual(firstPractice.map(({ id }) => id), repeatedPractice.map(({ id }) => id));
  assert.equal(workspaceResponseSchema.parse((await a.call("/api/workspace")).data).shipments.length, practiceCases.length);
  for (const example of practiceCases) {
    const shipment = firstPractice.find(({ reference }) => reference === example.input.reference);
    assert.ok(shipment);
    const path = `/api/shipments/${encodeURIComponent(shipment.id)}/workflow`;
    assert.equal((await b.call(path)).response.status, 404);
    assert.equal((await a.call("/api/runs/preview", { scenarioId: shipment.id })).response.status, 409);
    const verified = workflowResponseSchema.parse((await a.call(path, {
      action: "verify",
      expectedVersion: shipment.version,
      expectedWorkflowRevision: shipment.workflowRevision,
      checks: { destination: true, deadline: true, budget: true, quotes: true },
    })).data);
    assert.equal(verified.stage, "ready");
    const proposal = proposalSchema.parse((await a.call("/api/runs/preview", { scenarioId: shipment.id })).data);
    assert.equal(proposal.report.decision, example.expected);
    assert.equal(proposal.report.chosenRouteId, example.chosenRouteId ?? null);
    assert.equal(proposal.proposalToken, null);

    if (example.expected !== "recommend_reroute") {
      const outcome = workflowResponseSchema.parse((await a.call(path)).data);
      assert.equal(outcome.stage, "review_decision");
      assert.equal(workflowResponseSchema.parse((await a.call(path, {
        action: "close",
        expectedVersion: outcome.shipment.version,
        expectedWorkflowRevision: outcome.shipment.workflowRevision,
        disposition: example.expected === "hold" ? "held" : "escalated",
        note: "Integration check recorded the practice outcome.",
        checks: { receipt: true, details: true, notice: true },
      })).data).stage, "closed");
    }
  }
  assert.ok((await loadPractice()).every((shipment) => shipment.workflow.verifiedVersion === shipment.version));
  console.log("PASS: four practice cases; concurrent imports, tenant isolation, fact verification, expected decisions, hold and escalation closure.");

  const pdfForm = new FormData();
  pdfForm.set("extractor", "ai");
  pdfForm.set(
    "file",
    new File(
      [fixturePdf(INTAKE_EXAMPLE.replace("REC-1001", `PDF-${suffix}`))],
      "carrier-quote.pdf",
      { type: "application/pdf" },
    ),
  );
  const pdfResponse = await fetch(origin + "/api/intakes", {
    method: "POST",
    headers: {
      Origin: origin,
      Cookie: [...a.cookies].map(([k, v]) => `${k}=${v}`).join(";"),
    },
    body: pdfForm,
  });
  const pdfData: unknown = await pdfResponse.json();
  assert.equal(pdfResponse.status, 201, JSON.stringify(pdfData));
  const pdfIntake = z.object({ intake: intakeSchema }).parse(pdfData).intake;
  assert.equal(pdfIntake.status, "ready");
  assert.equal(pdfIntake.extractor, "labeled_text");
  assert.equal(pdfIntake.usage.inputTokens, 0);
  assert.equal(pdfIntake.values.routes.length, 3);
  // Real local-parser intake: missing facts, isolation, corrections and concurrent confirmation.
  const intakeSource = INTAKE_EXAMPLE.replace(
    "REC-1001",
    `INTAKE-${suffix}`,
  ).replace("Budget cap USD: 4500\n", "");
  let intakeResult = await a.call("/api/intakes", {
    sourceName: "Integration carrier update",
    sourceText: intakeSource,
    extractor: "labeled_text",
  });
  assert.equal(
    intakeResult.response.status,
    201,
    JSON.stringify(intakeResult.data),
  );
  let intake = z
    .object({ intake: intakeSchema })
    .parse(intakeResult.data).intake;
  assert.equal(intake.status, "needs_input");
  assert.equal(intake.usage.inputTokens, 0);
  assert.equal(
    (await b.call(`/api/intakes/${intake.id}`)).response.status,
    404,
  );
  assert.equal(
    (
      await a.call(`/api/intakes/${intake.id}/confirm`, {
        expectedVersion: intake.version,
        factsConfirmed: true,
      })
    ).response.status,
    409,
  );
  intakeResult = await a.call(
    `/api/intakes/${intake.id}`,
    {
      expectedVersion: intake.version,
      values: { ...intake.values, budgetCapUsd: "4500" },
    },
    "PATCH",
  );
  assert.equal(
    intakeResult.response.status,
    200,
    JSON.stringify(intakeResult.data),
  );
  intake = z.object({ intake: intakeSchema }).parse(intakeResult.data).intake;
  assert.equal(intake.status, "ready");
  assert.equal(
    (
      await a.call(`/api/intakes/${intake.id}/confirm`, {
        expectedVersion: intake.version,
        factsConfirmed: false,
      })
    ).response.status,
    400,
  );
  const confirmations = await Promise.all(
    Array.from({ length: 3 }, () =>
      a.call(`/api/intakes/${intake.id}/confirm`, {
        expectedVersion: intake.version,
        factsConfirmed: true,
      }),
    ),
  );
  const converted = confirmations.map((r) => {
    assert.equal(r.response.status, 200, JSON.stringify(r.data));
    return z.object({ shipment: shipmentViewSchema }).parse(r.data).shipment;
  });
  assert.equal(new Set(converted.map((s) => s.id)).size, 1);
  let checkpoint = workflowResponseSchema.parse(
    (await a.call(`/api/shipments/${converted[0].id}/workflow`)).data,
  );
  assert.equal(checkpoint.stage, "ready");
  const checkpointAction = (action: Record<string, unknown>) =>
    a.call(`/api/shipments/${converted[0].id}/workflow`, {
      ...action,
      expectedVersion: checkpoint.shipment.version,
      expectedWorkflowRevision: checkpoint.shipment.workflowRevision,
    });
  let changed = await checkpointAction({
    action: "ask",
    question: "Which delivery deadline is confirmed by the customer?",
  });
  assert.equal(changed.response.status, 200);
  checkpoint = workflowResponseSchema.parse(changed.data);
  assert.equal(checkpoint.stage, "needs_input");
  assert.equal(
    (await a.call("/api/runs/preview", { scenarioId: converted[0].id }))
      .response.status,
    409,
  );
  changed = await checkpointAction({
    action: "answer",
    answer: "The contract confirms day 5; the saved facts already match.",
  });
  assert.equal(changed.response.status, 200);
  checkpoint = workflowResponseSchema.parse(changed.data);
  assert.equal(checkpoint.stage, "verify_facts");
  changed = await checkpointAction({
    action: "verify",
    checks: { destination: true, deadline: true, budget: true, quotes: true },
  });
  assert.equal(changed.response.status, 200);
  checkpoint = workflowResponseSchema.parse(changed.data);
  assert.equal(checkpoint.stage, "ready");
  assert.equal(
    (await a.call("/api/runs/preview", { scenarioId: converted[0].id }))
      .response.status,
    200,
  );
  // Real HTTP MCP clarification request, persisted by the server control path (not a model run).
  const clarificationRunId=randomUUID();
  const active=await beginRun(userA,converted[0].id,clarificationRunId,"live");
  await assert.rejects(()=>beginRun(userA,converted[0].id,randomUUID(),"live"),/already running/);
  const mcp=await connectTools(origin,claims("mcp",{runId:clarificationRunId,scenarioId:converted[0].id,workspaceId:userA.workspaceId,revision:active.shipmentVersion,scope:"analysis",session:"integration"}),new AbortController().signal);
  let question="";
  try {
   const output=z.object({question:z.string(),requested:z.literal(true),bookingAllowed:z.literal(false)}).parse(await mcp.call("request_clarification",{question:"Which carrier ETA was confirmed against the latest update?"}));
   question=output.question;
  } finally { await mcp.close(); }
  await pauseRunForInput(userA,clarificationRunId,question,[],{inputTokens:0,outputTokens:0},1);
  checkpoint=workflowResponseSchema.parse((await a.call(`/api/shipments/${converted[0].id}/workflow`)).data);
  assert.equal(checkpoint.stage,"needs_input");
  assert.equal(checkpoint.shipment.workflow.question,question);
  assert.equal(checkpoint.run?.status,"needs_input");
  await assert.rejects(()=>pauseRunForInput(userA,clarificationRunId,question,[],{inputTokens:0,outputTokens:0},1),/current saved case/);
  changed=await checkpointAction({action:"answer",answer:"The signed source confirms the existing day 5 delivery deadline."});
  checkpoint=workflowResponseSchema.parse(changed.data);
  changed=await checkpointAction({action:"verify",checks:{destination:true,deadline:true,budget:true,quotes:true}});
  checkpoint=workflowResponseSchema.parse(changed.data);
  assert.equal(checkpoint.stage,"ready");
  assert.equal((await a.call("/api/runs/preview",{scenarioId:converted[0].id})).response.status,200);
  let r = await a.call("/api/shipments", {
    ...scenarioToInput(getScenario("express")),
    reference: `TEST-${suffix}`,
    customerName: "Integration-only customer",
  });
  assert.equal(r.response.status, 201, JSON.stringify(r.data));
  let shipment = z
    .object({ shipment: shipmentViewSchema })
    .parse(r.data).shipment;
  r = await b.call(`/api/shipments/${shipment.id}`);
  assert.equal(r.response.status, 404);
  const verifyFacts = async () => {
    const current = await a.call(`/api/shipments/${shipment.id}/workflow`);
    const flow = z.object({ shipment: shipmentViewSchema }).parse(current.data);
    const verified = await a.call(`/api/shipments/${shipment.id}/workflow`, {
      action: "verify",
      expectedVersion: flow.shipment.version,
      expectedWorkflowRevision: flow.shipment.workflowRevision,
      checks: { destination: true, deadline: true, budget: true, quotes: true },
    });
    assert.equal(verified.response.status, 200, JSON.stringify(verified.data));
  };
  r = await a.call("/api/runs/preview", { scenarioId: shipment.id });
  assert.equal(
    r.response.status,
    409,
    "unverified private facts must not be analyzed",
  );
  await verifyFacts();
  r = await a.call("/api/runs/preview", { scenarioId: shipment.id });
  assert.equal(r.response.status, 200, JSON.stringify(r.data));
  r = await a.call("/api/runs");
  const runList = z
    .object({ runs: z.array(z.object({ id: z.string(), mode: z.string() })) })
    .parse(r.data);
  assert.ok(runList.runs.length >= 1);
  assert.equal(runList.runs[0].mode, "preview");
  r = await a.call(`/api/runs/${runList.runs[0].id}`);
  assert.equal(
    z.object({ run: runDetailSchema }).parse(r.data).run.proposal
      ?.proposalToken,
    null,
  );
  r = await b.call(`/api/runs/${runList.runs[0].id}`);
  assert.equal(r.response.status, 404);
  const input = scenarioToInput(getScenario("express"));
  input.reference = shipment.reference;
  input.customerName = "Updated integration customer";
  r = await a.call(
    `/api/shipments/${shipment.id}`,
    { ...input, expectedVersion: shipment.version },
    "PATCH",
  );
  assert.equal(r.response.status, 200);
  shipment = z.object({ shipment: shipmentViewSchema }).parse(r.data).shipment;
  r = await a.call(
    `/api/shipments/${shipment.id}`,
    { ...input, expectedVersion: 1 },
    "PATCH",
  );
  assert.equal(r.response.status, 409);
  await a.call("/api/scenarios");
  await b.call("/api/scenarios");
  const makeProposal = async () => {
    await verifyFacts();
    const id = randomUUID();
    const run = await beginRun(userA, shipment.id, id, "live");
    const proposal = buildPreview(run.snapshot, id);
    proposal.expiresAt = new Date(Date.now() + 600000).toISOString();
    proposal.report.rationale =
      "Integration harness report: verifies authorization and booking persistence, not model generation.";
    await finishRun(userA, id, { proposal });
    // A completed decision stays saved without entering the approval queue.
    const beforeSubmit = await a.call(`/api/runs/${id}`);
    assert.equal(z.object({ run: z.object({ status: z.string() }) }).parse(beforeSubmit.data).run.status, "completed");
    assert.equal((await a.call(`/api/runs/${id}/submit`, {})).response.status, 200);
    const runs = (await database()).runs;
    const original = await runs.findOne({ _id: id, workspaceId: userA.workspaceId });
    assert.ok(original?.submittedAt && original.submittedBy);
    assert.equal((await a.call(`/api/runs/${id}/submit`, {})).response.status, 200);
    assert.equal((await runs.findOne({ _id: id, workspaceId: userA.workspaceId }))?.submittedAt, original.submittedAt);
    const route = proposal.options.find(
      (option) => option.routeId === proposal.report.chosenRouteId,
    );
    assert.ok(route);
    const sessionCookie = a.cookies.get("reroute_session");
    assert.ok(sessionCookie);
    const session = verify(sessionCookie, "session").runId;
    return {
      id,
      route,
      proposalToken: sign(
        claims("proposal", {
          runId: id,
          scenarioId: shipment.id,
          workspaceId: userA.workspaceId,
          revision: shipment.version,
          routeId: route.routeId,
          costCents: route.bookingCostCents,
          session,
        }),
      ),
    };
  };
  const stale = await makeProposal();
  const rejection = { reason: "Carrier capacity is unconfirmed." };
  for (let attempt = 0; attempt < 2; attempt++) {
    const rejected = await a.call(`/api/runs/${stale.id}/reject`, rejection);
    assert.equal(rejected.response.status, 200, JSON.stringify(rejected.data));
    assert.equal(z.object({ run: z.object({ rejectionReason: z.string() }) }).parse(rejected.data).run.rejectionReason, rejection.reason);
  }
  const rejectedCase = workflowResponseSchema.parse((await a.call(`/api/shipments/${shipment.id}/workflow`)).data);
  assert.equal(rejectedCase.shipment.caseStatus, "REJECTED");
  r = await a.call(
    `/api/shipments/${shipment.id}`,
    { ...input, expectedVersion: shipment.version },
    "PATCH",
  );
  assert.equal(r.response.status, 200);
  shipment = z.object({ shipment: shipmentViewSchema }).parse(r.data).shipment;
  r = await a.call("/api/approve", {
    proposalToken: stale.proposalToken,
    routeId: stale.route.routeId,
    costCents: stale.route.bookingCostCents,
  });
  assert.equal(r.response.status, 409);
  const pending = await makeProposal();
  const pendingDb = await database();
  await pendingDb.runs.updateOne({ _id: pending.id }, {
    $set: { "proposal.expiresAt": new Date(Date.now() - 600000).toISOString() },
  });
  await assert.rejects(() => beginRun(userA, shipment.id, randomUUID(), "live"), /already in manager review/);
  const queue = await a.call("/api/runs?view=approvals");
  const queued = z.object({ runs: z.array(z.object({ id: z.string() })) }).parse(queue.data).runs;
  assert.ok(queued.some(({ id }) => id === pending.id), "A submitted proposal remains visible after its original token expires");
  const currentProposal = await a.call(`/api/runs/${pending.id}`);
  const refreshedToken = z.object({ run: z.object({ proposal: z.object({ proposalToken: z.string() }) }) }).parse(currentProposal.data).run.proposal.proposalToken;
  const approvalBody = {
    proposalToken: refreshedToken,
    routeId: pending.route.routeId,
    costCents: pending.route.bookingCostCents,
  };
  r = await a.call("/api/approve", { ...approvalBody, costCents: 1 });
  assert.equal(r.response.status, 400);
  r = await b.call("/api/approve", approvalBody);
  assert.notEqual(r.response.status, 200);
  const db = await database();
  await db.users.updateOne({ _id: userA.id }, { $set: { role: "operator" } });
  r = await a.call("/api/approve", approvalBody);
  assert.equal(r.response.status, 403);
  await db.users.updateOne({ _id: userA.id }, { $set: { role: "manager" } });
  r = await a.call("/api/approve", approvalBody);
  assert.equal(r.response.status, 200, JSON.stringify(r.data));
  const savedApproval = await db.approvals.findOne({ _id: pending.id });
  assert.ok(savedApproval?.approvedAt);
  await db.approvals.updateOne({ _id: pending.id }, { $set: { expiresAt: new Date(0) } });
  r = await a.call("/api/approve", approvalBody);
  assert.equal(r.response.status, 200, JSON.stringify(r.data));
  assert.equal((await db.approvals.findOne({ _id: pending.id }))?.approvedAt, savedApproval.approvedAt);
  const approvalToken = z
    .object({ approvalToken: z.string() })
    .parse(r.data).approvalToken;
  const booked = await Promise.all(
    Array.from({ length: 3 }, () =>
      a.call("/api/book", {
        approvalToken,
        routeId: pending.route.routeId,
        costCents: pending.route.bookingCostCents,
      }),
    ),
  );
  for (const result of booked)
    assert.equal(result.response.status, 200, JSON.stringify(result.data));
  const ids = booked.map(
    (result) =>
      z.object({ bookingId: z.string() }).parse(result.data).bookingId,
  );
  assert.equal(new Set(ids).size, 1);
  assert.equal(
    await db.bookings.countDocuments({
      workspaceId: userA.workspaceId,
      runId: pending.id,
    }),
    1,
  );
  assert.equal(
    await db.activity.countDocuments({
      workspaceId: userA.workspaceId,
      kind: "booking_confirmed",
    }),
    1,
  );
  r = await a.call(
    `/api/shipments/${shipment.id}`,
    { ...input, expectedVersion: shipment.version },
    "PATCH",
  );
  assert.equal(r.response.status, 409);
  r = await a.call(`/api/runs/${pending.id}/reject`, {
    reason: "Too late to reject",
  });
  assert.equal(r.response.status, 409);
  let outcome = workflowResponseSchema.parse(
    (await a.call(`/api/shipments/${shipment.id}/workflow`)).data,
  );
  assert.equal(outcome.stage, "verify_outcome");
  const closeBody = {
    action: "close",
    expectedVersion: outcome.shipment.version,
    expectedWorkflowRevision: outcome.shipment.workflowRevision,
    disposition: "booking_verified",
    note: "Integration operator checked receipt, route, quote and notice draft.",
    checks: { receipt: true, details: true, notice: true },
  };
  r = await a.call(`/api/shipments/${shipment.id}/workflow`, {
    ...closeBody,
    checks: { receipt: false, details: true, notice: true },
  });
  assert.equal(r.response.status, 400);
  r = await a.call(`/api/shipments/${shipment.id}/workflow`, closeBody);
  assert.equal(r.response.status, 200, JSON.stringify(r.data));
  outcome = workflowResponseSchema.parse(r.data);
  assert.equal(outcome.stage, "closed");
  assert.equal(outcome.shipment.workflow.closure?.bookingId, ids[0]);
  r = await a.call(`/api/shipments/${shipment.id}/workflow`, {
    action: "reopen",
    expectedVersion: outcome.shipment.version,
    expectedWorkflowRevision: outcome.shipment.workflowRevision,
    reason: "Follow up on the carrier handoff.",
  });
  assert.equal(r.response.status, 200);
  assert.equal(workflowResponseSchema.parse(r.data).stage, "verify_outcome");
  r = await a.call("/api/settings");
  const settings = z
    .object({ settings: z.record(z.string(), z.unknown()) })
    .parse(r.data).settings;
  r = await a.call(
    "/api/settings",
    { ...settings, workspaceName: "Updated integration workspace" },
    "PATCH",
  );
  assert.equal(r.response.status, 200);
  // Recovery token is issued directly by the harness; no actual email is sent.
  const resetDb=await database();
  const expired=await issuePasswordReset(userA.id);
  await resetDb.passwordResets.updateOne({_id:await import("../src/lib/auth").then(m=>m.hashSession(expired))},{$set:{expiresAt:new Date(Date.now()-1)}});
  assert.equal((await a.call("/api/auth/password/reset",{token:expired,password:"Updated-integration-password-2026!"})).response.status,400);
  const resetToken=await issuePasswordReset(userA.id);
  assert.equal(await resetDb.passwordResets.countDocuments({_id:resetToken}),0,"raw recovery token must not be stored");
  const resets=await Promise.all(Array.from({length:3},()=>a.call("/api/auth/password/reset",{token:resetToken,password:"Updated-integration-password-2026!"})));
  assert.equal(resets.filter(v=>v.response.status===200).length,1,"recovery token can be used once");
  assert.equal(resets.filter(v=>v.response.status===400).length,2);
  assert.equal(z.object({user:z.unknown().nullable()}).parse((await a.call("/api/auth/me")).data).user,null,"password reset revokes old sessions");
  assert.equal((await a.call("/api/auth/login",{email:userA.email,password})).response.status,401);
  assert.equal((await a.call("/api/auth/login",{email:userA.email,password:"Updated-integration-password-2026!"})).response.status,200);
  const protectedPage=await fetch(origin+"/dashboard",{redirect:"manual"});
  assert.equal(protectedPage.status,307);assert.equal(new URL(protectedPage.headers.get("location")??"",origin).pathname,"/login");
  const returnPage=await fetch(origin+"/cases/private?run=original",{redirect:"manual"});
  assert.equal(new URL(returnPage.headers.get("location")??"",origin).searchParams.get("next"),"/cases/private?run=original");
  const beforeLogout = new Map(a.cookies);
  r = await a.call("/api/auth/logout", {});
  assert.equal(r.response.status, 200);
  a.cookies.clear();
  for (const pair of beforeLogout) a.cookies.set(...pair);
  r = await a.call("/api/auth/me");
  assert.equal(
    z.object({ user: z.unknown().nullable() }).parse(r.data).user,
    null,
  );
  console.log(
    "PASS: no public demo or fixture imports; protected return navigation; expired/one-use password recovery and session revocation; persistent native registration/session revocation; tenant isolation; shipment CRUD/version conflict; saved preview; stale/tampered/role-restricted approvals; real MCP booking; 3 concurrent retries -> 1 booking/audit entry; settings persistence; real MCP clarification pause; duplicate investigation blocked; real PDF extraction with AI bypass; local intake/clarifications; concurrent confirmation -> one shipment; human closure/reopening. Model report was generated by the TEST HARNESS, not an LLM.",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : "SaaS verification failed",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (owners.length) {
        const db = await database();
        const filter = { workspaceId: { $in: owners } };
        await Promise.all([
          db.passwordResets.deleteMany({userId:{$in:(await db.users.find(filter).toArray()).map(u=>u.id)}}),
          db.sessions.deleteMany({
            userId: {
              $in: (await db.users.find(filter).toArray()).map((u) => u.id),
            },
          }),
          db.shipments.deleteMany(filter),
          db.runs.deleteMany(filter),
          db.activity.deleteMany(filter),
          db.approvals.deleteMany(filter),
          db.bookings.deleteMany(filter),
          db.intakes.deleteMany(filter),
        ]);
        await db.users.deleteMany(filter);
        await db.workspaces.deleteMany({ _id: { $in: owners } });
      }
    } finally {
      await closeDatabase();
    }
  });
