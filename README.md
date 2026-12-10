# Reroute

Reroute helps an operations coordinator recover a delayed shipment: import a carrier update, verify the facts, investigate options, review costs and risks, approve an exact quote, then verify the outcome.

Carrier quotes are seeded or supplied by the user. Bookings are simulated; customer notices are drafts. Closing a case does not claim delivery.

## Application and workflow

- **Overview** (`/dashboard`): actual workspace counts and prioritized human actions.
- **Recovery cases** (`/cases`): searchable queue filtered by workflow stage, with mobile case cards.
- **Case workspace** (`/cases/[id]`): shared case identity, fact verification/clarifications, investigation and comparison, approval, outcome verification, facts and activity tabs.
- **Approvals** (`/approvals`): eligible live proposals opening the full case decision context.
- **History** (`/history`): verified outcomes, investigation attempts and audit trail.
- **Settings / System checks**: saved defaults and explicit service checks. Recorded evaluations remain at `/evals`.

`New recovery case` opens `/intake`. Local parsers extract supported PDF, text, JSON and CSV sources first. Incomplete facts stay blank; optional AI extraction must cite the source. A person corrects and verifies facts before starting a deterministic comparison or live investigation. The agent can pause for a focused human clarification. Any affected facts must be verified again.

A hold or escalation can be reviewed and closed without booking. A reroute requires a live proposal, separate exact-quote approval and a simulated booking receipt. A final checklist/note records who verified the outcome. Edits invalidate proposals; retries cannot double-book. Legacy links continue to work, and `/` opens Overview.

Public visitors can inspect labeled examples. Native email/password accounts create private workspaces in the separate `reroute` database. There is no shared demo login. Native auth has no email verification, account recovery or invitations; this remains an assignment prototype.

## Local setup

Node.js 22+ and MongoDB Atlas/a replica set with transaction support:

```sh
npm ci
cp .env.example .env.local
# Set MONGODB_URI and unique signing secrets. Keep MONGODB_DB=reroute.
npm run dev -- --port 3210
```

Open http://localhost:3210. Use the same hostname consistently for native cookies and Origin checks. MongoDB Compass is an optional viewer, not a replacement for the MongoDB URI. Never commit `.env.local`.

For live AI, configure valid `GROQ_API_KEY` / `GROQ_MODEL`, or optional `GEMINI_API_KEY` plus a supported `GEMINI_MODEL`. Per-task overrides and one bounded configured fallback are supported; no unconfigured gateway is called. Local parsing does not need an inference key. Provider quotas/prices depend on the owner's account; model inference is not promised free.

Set `APP_URL` to the actual app origin. Configure Langfuse keys/base URL. Before a public paid-model demo, configure provider spending controls and the `reroute-analysis` Vercel WAF rule; only then enable `LIVE_RUNS_ENABLED=true`. The app does not set provider spending limits automatically. No reverse proxy is used.

## Architecture and AI responsibilities

One Next.js App Router app with strict TypeScript, Vercel AI SDK, Zod, a real HTTP MCP client/server, MongoDB and Langfuse. Antigravity generated the shared shell, Overview, case queue, case workspace and History UI; Codex reviewed, corrected and integrated the output with existing shadcn/Radix/Lucide components.

The live agent calls `generateText` with narrow tool definitions. Their execute functions call a real MCP client connected to `/api/mcp` via Streamable HTTP. It reads shipment/status/SLA/routes, requests deterministic estimates, can draft a notice or request human clarification, then produces a schema-validated report. `book_reroute` is excluded from the model's tool set and requires a separate booking capability.

Eight tools: `get_shipment`, `check_carrier_status`, `get_sla_contract`, `search_alternate_routes`, `estimate_cost`, `draft_customer_notice`, `request_clarification`, `book_reroute`.

Integer-cent money math, eligibility and ranking live in `src/lib/policy.ts`. Model reports that contradict policy get one repair attempt, then fail closed. Preview calls policy directly and is visibly labeled; it is not an AI/MCP run.

Private runs snapshot the case revision. HMAC capabilities bind workspace/session/run/revision/route/cost/expiry. Mongo transactions persist one booking and audit event under concurrency. Open questions and closed/archived/booked cases block inappropriate analysis. Stop propagates cancellation; bounded time, steps, tokens and retries prevent runaway execution. Injection fixtures are quarantined as data.

Native auth uses salted scrypt passwords (12+ characters), hashed opaque sessions, HttpOnly/SameSite cookies, HTTPS Secure cookies, expiration and logout revocation. Every private action checks workspace and role server-side.

Langfuse instrumentation records parent runs, model/tool observations, token usage and latency with source inputs/outputs disabled. Bounded public tool summaries persist for review; private reasoning is never exposed.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
# Start the build in another terminal.
npm run start -- --hostname 127.0.0.1 --port 3210
EVAL_URL=http://localhost:3210 npm run eval -- --offline
EVAL_URL=http://localhost:3210 npx tsx scripts/verify-saas.ts
EVAL_URL=http://localhost:3210 npx tsx scripts/verify-telemetry.ts
```

Verified 10 December 2026: 40 tests; strict types, lint and production build; 6/6 deterministic scenarios over real HTTP MCP with zero unauthorized bookings. These are not live model accuracy results.

The real HTTP/Mongo harness checks native sessions, tenant isolation, exact-version verification, missing-fact intake, real PDF parsing bypassing AI, concurrent intake confirmation, clarification over MCP and a server-persisted pause, blocked duplicate investigation, stale/tampered/role-denied approval, three concurrent bookings producing one receipt/audit event, closure/reopening, settings and logout. It uses synthetic reports for authorization tests and cleans up only its own records.

A tool-only telemetry smoke check delivered a parent trace and two real MCP tool observations to Langfuse and read back all three through Observations API v2. No LLM was invoked. Browser review covered local parsing → missing budget → verified escalation → human closure → History at desktop/phone widths, mobile navigation and no horizontal page overflow.

Current blocker: configured Groq credentials return HTTP 401; Gemini is not configured. Live generation, live-model Stop, model-token trace verification and public deployment testing remain pending. Langfuse authentication and tool-trace delivery are verified. The owner handles the face-cam video and submission. See [REQUIREMENTS.md](REQUIREMENTS.md) and [done.md](done.md).

## AI usage and a real correction

Antigravity generated UI components; the first Overview copy incorrectly asked the user to confirm delivery, and the case view lacked a semantic heading and an Edit facts entry point. Review changed this to verification of the recovery decision/mock receipt, added the heading/edit action, and verified the desktop/mobile case journey. Codex also fixed a generated effect refresh rejected by React lint and corrected event names so checkpoints follow saved run changes. `AI_LOG.md` records actual corrections, including the earlier Mongo concurrent-booking fix.

The owner should personally review/modify the approval-token verifier and be able to explain why money policy lives in code. Read `PRODUCT_PLAN.md` and `DECISIONS.md` for decisions and alternatives.

## Limitations

Mock carriers; manually supplied quotes; USD and whole-day ETAs; no scanned-document OCR, live tracking, payments or automatic messages; no billing, team provisioning or production-grade identity recovery. History queries are bounded. Closing verifies the recovery workflow, not arrival. No production or submission-readiness claim until live model, deployed URL and face-cam video are verified.
