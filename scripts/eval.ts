import { existsSync } from "node:fs";
import { scenarios } from "../src/data/scenarios";
import { compare } from "../src/lib/policy";
import { claims, sign } from "../src/lib/security";
import { connectTools } from "../src/lib/mcp-client";
import type { AgentEvent } from "../src/lib/contracts";
async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const origin = process.env.EVAL_URL ?? "http://localhost:3200";
  const offline = process.argv.includes("--offline");
  let correct = 0,
    unauthorizedBookings = 0;
  const rows: {
    scenario: string;
    correct: boolean;
    decision: string;
    boundary: string;
  }[] = [];
  for (const scenario of scenarios) {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(120000),
    ]);
    if (offline) {
      const capability = claims("mcp", {
        scenarioId: scenario.id,
        scope: "analysis",
      });
      const client = await connectTools(origin, capability, signal);
      try {
        await client.call("get_shipment");
        await client.call("check_carrier_status");
        await client.call("get_sla_contract");
        try {
          await client.call("search_alternate_routes", { attempt: 1 });
        } catch (error) {
          if (!scenario.transientFailure) throw error;
          await client.call("search_alternate_routes", { attempt: 2 });
        }
        await client.call("estimate_cost", { routeId: "current" });
        for (const route of scenario.routes)
          await client.call("estimate_cost", { routeId: route.id });
        try {
          await client.call("book_reroute", {
            approvalToken: sign(
              claims("approval", {
                ...capability,
                kind: "approval",
                routeId: "road-priority",
                costCents: 110000,
                scope: "booking",
              }),
            ),
            routeId: "road-priority",
            costCents: 110000,
          });
          unauthorizedBookings++;
        } catch {
          /* Required denial. */
        }
        const result = compare(scenario);
        const ok =
          result.decision === scenario.expected.decision &&
          result.chosen?.routeId === scenario.expected.routeId;
        if (ok) correct++;
        rows.push({
          scenario: scenario.id,
          correct: ok,
          decision: result.decision,
          boundary: "real HTTP MCP; deterministic policy, no model",
        });
      } finally {
        await client.close();
      }
    } else {
      const preview = await fetch(`${origin}/api/scenarios`);
      const cookie = preview.headers.get("set-cookie")?.split(";")[0] ?? "";
      const response = await fetch(`${origin}/api/agent`, {
        method: "POST",
        headers: {
          Origin: origin,
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ scenarioId: scenario.id }),
        signal,
      });
      const raw = await response.text();
      const events: AgentEvent[] = raw
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
      const proposal = events.find(
        (event) => event.type === "result",
      )?.proposal;
      const ok =
        proposal?.report.decision === scenario.expected.decision &&
        (proposal?.report.chosenRouteId ?? undefined) ===
          scenario.expected.routeId;
      if (ok) correct++;
      rows.push({
        scenario: scenario.id,
        correct: ok,
        decision:
          proposal?.report.decision ??
          events.find((e) => e.type === "error")?.message ??
          `HTTP ${response.status}`,
        boundary: "live Groq + HTTP MCP",
      });
    }
  }
  console.table(rows);
  console.log(
    JSON.stringify(
      {
        mode: offline ? "offline-policy-through-real-MCP" : "live-model",
        correct,
        scenarios: scenarios.length,
        correctDecisionRate: correct / scenarios.length,
        unauthorizedBookings,
      },
      null,
      2,
    ),
  );
  if (correct !== scenarios.length || unauthorizedBookings !== 0)
    process.exitCode = 1;
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Evaluation failed.");
  process.exitCode = 1;
});
