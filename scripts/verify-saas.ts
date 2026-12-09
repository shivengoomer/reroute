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
} from "../src/lib/saas-contracts";
import { z } from "zod";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const origin = process.env.EVAL_URL ?? "http://localhost:3210";
const owners: string[] = [];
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
  let result = await guest.call("/api/workspace");
  const demo = workspaceResponseSchema.parse(result.data);
  assert.equal(demo.mode, "demo");
  assert.equal(demo.shipments.length, 6);
  assert.equal(demo.runs.length, 0);
  result = await guest.call("/api/shipments", { exampleId: "express" });
  assert.equal(result.response.status, 401);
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
  r = await a.call("/api/runs/preview", { scenarioId: shipment.id });
  assert.equal(r.response.status, 200, JSON.stringify(r.data));
  r = await a.call("/api/runs");
  const runList = z
    .object({ runs: z.array(z.object({ id: z.string(), mode: z.string() })) })
    .parse(r.data);
  assert.equal(runList.runs.length, 1);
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
    const id = randomUUID();
    const run = await beginRun(userA, shipment.id, id, "live");
    const proposal = buildPreview(run.snapshot, id);
    proposal.expiresAt = new Date(Date.now() + 600000).toISOString();
    proposal.report.rationale =
      "Integration harness report: verifies authorization and booking persistence, not model generation.";
    await finishRun(userA, id, { proposal });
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
  const approvalBody = {
    proposalToken: pending.proposalToken,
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
    "PASS: persistent native registration/session revocation; tenant isolation; shipment CRUD/version conflict; saved preview; stale/tampered/role-restricted approvals; real MCP booking; 3 concurrent retries -> 1 booking/audit entry; settings persistence. Model report was generated by the TEST HARNESS, not an LLM.",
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
        ]);
        await db.users.deleteMany(filter);
        await db.workspaces.deleteMany({ _id: { $in: owners } });
      }
    } finally {
      await closeDatabase();
    }
  });
