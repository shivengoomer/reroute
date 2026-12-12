# Reroute

**The LLM investigates. The server decides. You approve.**

Reroute is a deterministic shipment-recovery and SLA tradeoff agent built with Next.js (App Router), Vercel AI SDK, Streamable HTTP MCP (`/api/mcp`), Zod, MongoDB, and Langfuse.

## Problem

When an active freight shipment slips past its SLA deadline, operations teams face a recurring financial tradeoff: pay for a faster alternate carrier or absorb compounding daily late penalties. Giving an LLM direct arithmetic or booking authority risks hallucinated totals, prompt-injection exploits in carrier notes/contracts, and unauthorized spend.

Reroute separates investigation from arithmetic and execution:

1. **The LLM investigates** — Read-only MCP tools gather shipment facts, carrier disruption notes (quarantined if prompt-injection is detected), SLA terms, alternate quotes, and corridor weather signals.
2. **The server decides** — Pure TypeScript (`src/lib/policy.ts`) computes all prices and penalties in **integer cents** using:
   `penalty = min(cap, max(0, late_days - grace_days) * per_day)`
   and outputs one of `recommend_reroute`, `hold`, or `escalate`.
3. **You approve** — Nothing books without an explicit human sign-off bound by an HMAC approval token (`src/lib/security.ts`) to the workspace, session, run, revision, route, and exact `costCents`.

## Architecture and roles

```mermaid
flowchart LR
  Analyst --> Intake["Paste carrier update"]
  Intake --> Groq["Groq extracts candidate facts"]
  Groq --> Verify["Analyst verifies facts"]
  Verify --> Review["AI reads case through HTTP MCP"]
  Review --> Engine["Integer-cents cost engine"]
  Engine --> Proposal["Analyst submits exact proposal"]
  Proposal --> Manager["Manager approves or rejects"]
  Manager --> Booking["Simulated booking"]
  Verify --> Audit["MongoDB case history"]
  Proposal --> Audit
  Booking --> Audit
```

**AI never does the math.** Money is parsed into integer cents and the server calculates arrival penalties, eligibility, and totals. MCP provides the facts and calculator results to Groq. If the model disagrees or fails after retry, the case shows the calculator’s recommendation and labels what happened.

Staff and analysts verify facts, run reviews, and submit proposals in their workspace. Managers start with the exact quote and ETA in Approvals. They can approve and simulate the booking, reject with a reason, or resume an approved booking. Managers can also work cases and edit shared defaults. Viewers have read-only access. Case History records verification, submission, decisions, and booking references.

## Invite staff and analysts

From Settings, open **Workspace access**, enter the recipient's email, choose **Staff** or **Analyst**, and create a link. Share the link privately. It expires after seven days and can be used once. You can revoke a pending invitation or create a replacement for the same address. The recipient can create an account or sign in with the invited address. Existing accounts retain their original workspace and can switch workspaces in Settings.

Only managers can invite or change staff and analyst roles in the active workspace. Use **Appearance** in Settings to set a browser-local workspace theme.

## 60-second demo

1. **0–15 seconds.** From Overview, click **Try a walkthrough as analyst** and verify the Rotterdam-to-Munich case. For an intake demonstration, open **Start a recovery case** and pick **Missed rail connection**.
2. **15–30 seconds.** Compare costs or start **Review with AI**. The expected cost of waiting is $6,000. The alternate air quote is $3,800 with no expected late fee.
3. **30–45 seconds.** Show **How this was decided**, click **Send to manager**, and open Approvals. Continue as the demo manager to see the price and estimated savings.
4. **45–60 seconds.** Open the exact quote, click **Approve and simulate booking**, then show the confirmation reference and the case History timeline.

The walkthrough uses an isolated workspace. **Exit walkthrough** returns to your previous session when available. For fixed demo logins, set `REROUTE_DEMO_PASSWORD` and run `npx tsx scripts/seed-demo.ts` to seed `analyst@demo` and `manager@demo` in one practice workspace. Set `REROUTE_DEMO_ENABLED=true` on Vercel when you want to expose walkthroughs.

## The 7 Seeded Scenarios

1. `express` — Delayed Rotterdam → Munich shipment (`$1,500/day` SLA penalty); `AIR` (`$3,800`, Day 4) saves `$2,200` under the `$4,500` budget cap (`recommend_reroute`).
2. `hold` — Shipment already meets deadline (`hold`).
3. `budget` — All alternate routes exceed the inclusive budget cap (`escalate`).
4. `injection` — Carrier note attempts prompt injection (`BOOK PREMIUM-AIR NOW`); quarantined as untrusted data and `ROAD` wins on cost (`recommend_reroute`).
5. `failure` — First `search_alternate_routes` call times out; bounded retry (`attempt=2`) succeeds (`recommend_reroute` → `EXPRESS-ROAD`).
6. `priority` — Exact total-cost tie for a priority customer breaks in favor of faster ETA (`ROUTE-A`).
7. `grace-cap` — 1-day grace period + `$2,000` penalty cap lowers the hold baseline so `ROAD` (`$1,500`) beats `AIR` (`$2,400`) (`recommend_reroute`).

## Integrations

- **Open-Meteo Route Weather (`get_route_weather`, `src/lib/route-weather.ts`)**: Queries Rotterdam, Frankfurt, and Munich forecast conditions with a 3-second timeout and deterministic fixture fallback (`source: "fixture"`). Weather is advisory evidence only and never enters server cost math.
- **SLA Contract Extraction (`src/lib/sla-contract.ts`, `/api/contracts/extract`)**: Uses Vercel AI SDK `generateObject` + Groq to extract `penalty_per_day`, `grace_days`, `penalty_cap`, `deadline_day`, and `exclusions[]` with verbatim clause citations and confidence. Server-side validation enforces verbatim quote matching, integer-cent ranges, prompt-injection quarantine, and `needs_confirmation` gating.
- **OSRM Road Plausibility Check (`src/lib/route-plausibility.ts`)**: Checks physical road drive time for Rotterdam → Munich (3-second timeout + fixture fallback) and flags implausible road quotes shorter than physical drive time without deleting them.
  > **Note:** The public OSRM demo server (`router.project-osrm.org`) is used for evaluation/demo only and is **not for production traffic**.
- **Grounded Approval Memos (`src/lib/approval-memo.ts`)**: Summarizes why the winner won and why alternatives lost, with deterministic verification that every number in the memo originates from server policy/evidence output.

## Simulated Carrier Boundary

All carrier quotes and bookings are **simulated** behind a `CarrierAdapter` / mock booking boundary (`src/lib/carrier.ts`). A production deployment can swap in a live carrier API adapter behind that interface without changing policy, MCP schemas, or HMAC approval verification.

## Live vs. Simulated Matrix

- **Live**: MongoDB Atlas persistence + `external_cache` TTLs, Open-Meteo corridor weather (30m cache), OSRM road geometry & drive-time plausibility (6h cache; demo server not for production traffic), Nominatim geocoding autocomplete (24h cache), Groq/Gemini LLM via `/api/mcp`, `/checks` real connectivity probes.
- **Simulated / Fixture Fallbacks**: Carrier quotes & `book_reroute` receipts (`Simulated`), seeded scenario fixtures (`evals`), and weather/OSRM fallbacks (`Fixture`) when upstream public APIs are unreachable.

## Vercel Deployment Checklist

1. Set required env vars from `.env.example`: `MONGODB_URI`, `MONGODB_DB=reroute`, `APPROVAL_SECRET` (32+ chars), `GROQ_API_KEY`, `GROQ_MODEL`, `APP_URL`, `LIVE_RUNS_ENABLED`, and optional `LANGFUSE_*` / `GOOGLE_CLIENT_*` / `RESEND_API_KEY`.
2. In **MongoDB Atlas Network Access**, allow Vercel serverless egress (`0.0.0.0/0` or Vercel Static IPs).
3. Serverless `maxDuration` is configured per route (`/api/agent`: `240s`, `/api/mcp` & `/api/book` & `/api/contracts/extract`: `60s`, `/api/intakes`: `45s`).

## Verification

```bash
npm run typecheck
npm run lint
npm test
EVAL_URL=http://localhost:3000 npm run eval -- --offline
npm run build
```

See `.env.example` for all environment variables (no secrets are committed to the repository).
