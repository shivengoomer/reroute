import { generateText } from "ai";
import { withModelRoute } from "./model-router";
import { formatUsd } from "./money";
import type { PolicyResult } from "./schemas";
import type { RouteWeatherResult } from "./route-weather";

export interface ApprovalMemoInput {
  shipmentRef: string;
  policyResult: PolicyResult;
  weather?: RouteWeatherResult;
  citedClauses?: string[];
}

export function collectAllowedNumbers(input: ApprovalMemoInput): Set<string> {
  const allowed = new Set<string>();
  const addCents = (cents: number) => {
    const dollars = cents / 100;
    allowed.add(String(dollars));
    allowed.add(dollars.toLocaleString("en-US"));
    allowed.add(formatUsd(cents).replace(/^\$/, ""));
  };

  addCents(input.policyResult.baselineCents);
  for (const opt of input.policyResult.options) {
    addCents(opt.priceCents);
    addCents(opt.penaltyCents);
    addCents(opt.totalCents);
    allowed.add(String(opt.etaDays));
  }
  if (input.weather) {
    for (const wp of input.weather.waypoints) {
      allowed.add(String(wp.windKmh));
      allowed.add(String(wp.precipitationMm));
    }
  }
  if (input.citedClauses) {
    for (const clause of input.citedClauses) {
      const nums = clause.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
      for (const n of nums) allowed.add(n);
    }
  }
  return allowed;
}

export function verifyMemoNumbersAgainstServer(
  memo: string,
  input: ApprovalMemoInput,
): { valid: boolean; unexpectedNumbers: string[] } {
  const allowed = collectAllowedNumbers(input);
  // Strip reference IDs like SHP-2048 before checking standalone numeric tokens
  const stripped = memo.replace(/\b[A-Z]+-\d+\b/g, "");
  const found = stripped.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
  const unexpectedNumbers = found.filter((n) => !allowed.has(n));
  return {
    valid: unexpectedNumbers.length === 0,
    unexpectedNumbers,
  };
}

export function buildDeterministicApprovalMemo(
  input: ApprovalMemoInput,
): string {
  const { policyResult, shipmentRef, weather, citedClauses } = input;
  const winner = policyResult.options.find(
    (o) => o.id === policyResult.chosenRouteId,
  );
  const losers = policyResult.options.filter(
    (o) => o.id !== policyResult.chosenRouteId,
  );

  const lines: string[] = [];
  if (policyResult.decision === "recommend_reroute" && winner) {
    lines.push(
      `${shipmentRef}: Recommend ${winner.id} (${formatUsd(winner.priceCents)} booking + ${formatUsd(winner.penaltyCents)} penalty = ${formatUsd(winner.totalCents)} total, ETA Day ${winner.etaDays}) vs hold baseline ${formatUsd(policyResult.baselineCents)}.`,
    );
  } else if (policyResult.decision === "hold") {
    lines.push(
      `${shipmentRef}: Recommend hold on current lane at ${formatUsd(policyResult.baselineCents)} baseline cost.`,
    );
  } else {
    lines.push(
      `${shipmentRef}: Escalate — no feasible route within budget against ${formatUsd(policyResult.baselineCents)} hold baseline.`,
    );
  }

  if (losers.length > 0) {
    const loserNotes = losers.map((l) =>
      l.plausible === false
        ? `${l.id} excluded (${l.implausibleReason ?? "implausible"})`
        : !l.feasible
          ? `${l.id} over budget (${formatUsd(l.priceCents)})`
          : `${l.id} higher total (${formatUsd(l.totalCents)}, ETA Day ${l.etaDays})`,
    );
    lines.push(`Rejected options: ${loserNotes.join("; ")}.`);
  }

  if (weather) {
    const summary = weather.waypoints
      .map((w) => `${w.waypoint}: ${w.condition} (${w.severity})`)
      .join(", ");
    lines.push(`Weather (${weather.source}): ${summary}.`);
  }

  if (citedClauses && citedClauses.length > 0) {
    lines.push(`Cited SLA clauses: ${citedClauses.join(" | ")}`);
  }

  return lines.join(" ");
}

export async function generateGroundedApprovalMemo(
  input: ApprovalMemoInput,
  signal?: AbortSignal,
): Promise<{ memo: string; grounded: boolean; source: "ai" | "deterministic" }> {
  const fallback = buildDeterministicApprovalMemo(input);
  try {
    const text = await withModelRoute<string>(
      "report",
      async (model, _route, routeSignal) => {
        const res = await generateText({
          model,
          abortSignal: routeSignal,
          maxRetries: 0,
          maxOutputTokens: 320,
          system:
            "Write a concise 2-3 sentence approval memo explaining why the winning decision won and why other routes lost, citing weather and SLA clauses if provided. Use ONLY the exact numbers provided in the prompt; never introduce new numbers or recalculate totals.",
          prompt: fallback,
        });
        return res.text.trim();
      },
      signal ?? AbortSignal.timeout(15000),
    );

    const check = verifyMemoNumbersAgainstServer(text, input);
    if (text && check.valid) {
      return { memo: text, grounded: true, source: "ai" };
    }
    return { memo: fallback, grounded: true, source: "deterministic" };
  } catch {
    return { memo: fallback, grounded: true, source: "deterministic" };
  }
}
