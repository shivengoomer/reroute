# Reroute — implementation record

Updated: 9 December 2026. This records implemented behavior and actual verification. It is not a claim that the assignment is ready to submit.

## Product

A shipment recovery SaaS for an operations manager: review a delayed shipment, compare alternate routes against delivery deadlines, SLA penalties and budget, then explicitly approve an exact quote before a simulated booking.

One application and one product agent. Carrier data is seeded or entered manually; bookings are mock confirmations and customer notices are drafts. No actual transport booking, payment, or customer message is sent.

## Application pages

- `/` opens `/dashboard` directly.
- `/dashboard`: workspace shipment counts, current hold-penalty exposure, shipment risk chart, prioritized next actions, filterable watchlist, AI workspace entry point, recent analyses and readiness summary. Counts come from loaded data.
- `/shipments`: search by reference/customer/lane; filter status, customer tier and source; open a case or start analysis.
- `/shipments/new`: create a private shipment with customer, origin/destination, cargo value, deadline, current ETA, SLA penalty, budget, disruption details and candidate carrier quotes.
- `/shipments/[id]`: shipment details, routes, SLA exposure, analysis entry point and relevant record actions.
- `/shipments/[id]/edit`: edit eligible private records with optimistic version checks. Booked and archived shipments cannot be edited.
- `/console`: AI Recovery workspace, scenario selection, deterministic preview, live analysis controls, streamed activity, Stop/retry, decision report, comparison table/charts and approval/booking flow. Saved runs can be restored through URL parameters.
- `/approvals`: eligible live proposals awaiting review; private workspace scoping. Preview runs do not enter the booking queue.
- `/runs`: persisted analysis history, mode/status and case links.
- `/runs/[id]`: saved decision, costs, evidence, usage, booking status and eligible review/rejection actions.
- `/activity`: workspace audit events and JSON/CSV exports. CSV values neutralize spreadsheet formula injection.
- `/checks`: honest configuration status and explicit service connection checks.
- `/evals`: recorded six-scenario expected/actual policy results with measurement time and unauthorized-booking count.
- `/settings`: persisted workspace name, operator name, timezone, USD currency and default budget/penalty settings.
- `/login` and `/auth`: native sign-in/registration and demo exploration.
- Dedicated error and not-found states.

## UI implemented so far

Shared responsive shell, grouped sidebar navigation, breadcrumbs, mobile navigation dialog, keyboard skip link, account actions and refresh. Components use shadcn/ui, Radix, Lucide and Recharts, including cards, buttons, tabs, tables, select controls, dialogs, accordions, tooltips, progress indicators and shared form primitives, plus responsive shipment cards.

The AI workspace visibly identifies the model and separates live execution from deterministic previews. It shows actual tool-call completion, token usage and latency when available. Results render a verdict, evidence, risks, route table, cost chart and ETA chart; approval remains a separate explicit action.

Loading, empty, error, retry, cancelled and success states are implemented. Read-only demo data and simulated bookings are labeled. Motion respects reduced-motion preferences.

**Slack-based visual redesign implemented:** the supplied `design.md` replaces the earlier Prisma direction. The app now uses Inter typography, aubergine primary actions/statistics, lavender secondary controls, warm neutral surfaces, 16px cards, simpler status badges and 4px form fields.

The dashboard was recomposed into an open statistics strip, one focused AI recovery band, a chart/priority panel and watchlist. The sidebar uses calmer selected states and a stronger workspace identity. AI Recovery has a compact agent introduction, a single shipment picker and expandable carrier context. Native account pages use a simpler form-first layout on phones. Phone shipment/watchlist tables become readable case cards with visible View case and Compare routes actions. Selected shipment changes update the console URL.

Browser checks covered desktop and 390px phone layouts, account form readiness, mobile navigation/search/cards, and the new scenario picker producing an over-budget escalation preview. No browser console errors were captured in these checks. The production build, lint, strict types and all 30 existing tests passed after the redesign.

Earlier landing/truck experiments remain as preserved files, but are not the current application entry point. Landing work was stopped at the owner's request.

## Native accounts and persistence

- Separate MongoDB database named `reroute`; the code selects this database and rejects a different configured database name.
- No Mentora collection data was read or modified.
- Native email/password registration creates a new private workspace and assigns authority on the server.
- Minimum 12-character passwords; salted asynchronous scrypt hashing and timing-safe verification.
- Opaque random session cookies; only session-token hashes are stored in MongoDB.
- HttpOnly/SameSite cookies, Secure on configured HTTPS, seven-day expiry and logout revocation.
- Session and rate-limit TTL indexes, unique email/booking constraints and workspace query indexes.
- Fresh server-side user/role checks; viewer/operator/manager permissions enforced for consequential actions.
- Workspace-scoped shipments, runs, approvals, bookings, settings and audit events.
- Private workspaces begin empty; copying a sample shipment is explicit.
- Persistent auth-attempt limits and bounded database connection/query settings.

## Agent and model implementation

- Groq provider through Vercel AI SDK; configured default model `openai/gpt-oss-120b`.
- A real Streamable HTTP MCP client invokes the app's `/api/mcp` tools.
- Seven tools: `get_shipment`, `check_carrier_status`, `get_sla_contract`, `search_alternate_routes`, `estimate_cost`, `draft_customer_notice`, `book_reroute`.
- Zod validation for external inputs, tool arguments/results and structured decision reports.
- Integer-cent cost, penalty, budget and decision arithmetic in deterministic code.
- Model report checked against server policy; one repair attempt, then an explicit failure.
- Finite step/token limits, run timeout, bounded tool retries and cancellation propagation.
- Streamed status/tool summaries; no hidden reasoning or secrets displayed.
- Over-budget escalation and an on-time hold decision are first-class paths.
- A malicious carrier-note fixture is flagged/quarantined and cannot grant booking authority.
- Langfuse instrumentation exists for run IDs, model/tool calls, tokens and latency; successful delivery still needs credentials and verification.

## Approval and booking safety

- Analysis capability cannot book.
- Signed proposals bind workspace, session, run, shipment revision, route, exact quote and expiry.
- Approval recomputes the policy/price on the server.
- Changed prices/routes, stale revisions, expired tokens, wrong sessions and cross-workspace access are rejected.
- Shipment edits invalidate pending proposals.
- MongoDB transactions atomically persist booking, shipment/run status and the audit event.
- Bounded transaction retries handle write conflicts.
- Concurrent confirmation retries return the same mock booking, with one booking and one audit record.
- Preview runs have no approval token and cannot book.

## API surface

`/api/health`, `/api/workspace`, `/api/scenarios`, `/api/preview`, `/api/agent`, `/api/mcp`, `/api/approve`, `/api/book`, `/api/shipments`, `/api/shipments/[id]`, `/api/shipments/[id]/archive`, `/api/runs`, `/api/runs/preview`, `/api/runs/[id]`, `/api/runs/[id]/reject`, `/api/activity`, `/api/settings`, `/api/checks`, and native `/api/auth/register`, `/login`, `/logout`, `/me` routes.

Mutations validate same-origin requests, including the exact configured `APP_URL` for reverse-proxy use; arbitrary forwarded hosts are not trusted. Request bodies are size-bounded. Database errors are sanitized. Security headers include frame denial, nosniff, referrer policy and browser permission restrictions.

## Verification actually completed

- ESLint, strict TypeScript and production build passed.
- 30 targeted tests passed: policy decisions, step/token caps, exact approval binding, forbidden booking capability, structured-report repair, carrier-note injection, cancellation, bounded retry, native auth/session checks, CSV formula safety, local redirects, input authority rejection and proxy-origin checks.
- Six deterministic seeded scenarios passed through real HTTP MCP calls: 6/6 correct decisions; zero unauthorized bookings. This is **not a live LLM accuracy score**.
- Evaluation script regenerates `src/evals/results.json` with current canonical routes and actual timings.
- Real MongoDB connection and replica-set transaction capability verified.
- Real MongoDB/HTTP integration harness passed native registration, session revocation, tenant isolation, shipment version conflicts, saved previews, stale/tampered/role-denied approvals, settings and real MCP mock-booking calls.
- Three concurrent booking confirmations produced one persisted booking and one audit event. The harness used a synthetic proposal, not a model-generated report, and removed only its own test records.
- Browser reviewed dashboard, watchlist filtering, desktop/phone navigation, AI workspace, public preview results, shipment search and service/approval states.
- Public dashboard and preview returned HTTP 200; preview selected AIR in the express scenario and had no booking authority.
- Configured-secret scan found zero matches in 101 staged files and no configured-secret matches in existing history before the implementation commit.

## Repository and review link

- Repository: https://github.com/shivengoomer/reroute
- Implementation branch: `codex/reroute-saas`
- Implementation commit before the new Slack redesign: `c6b1f4b`
- Branch was pushed successfully.
- Temporary reverse-proxy review URL: https://techrepublic-teaching-clicks-word.trycloudflare.com/dashboard
- The tunnel depends on this machine/server remaining online; it is not the final Vercel deployment.

## Documentation

`README.md`, `AGENTS.md`, `PLAN.md`, `DECISIONS.md`, `AI_LOG.md`, `.env.example`, canonical scenarios, unit tests, the MCP eval script and the isolated SaaS integration harness are present. AI_LOG records real corrections, including MongoDB write conflicts, stale evaluation IDs, redirect/CSV boundaries and reverse-proxy origin handling.

## Pending setup and work

1. Add a valid `GROQ_API_KEY`; live analysis is currently paused by `LIVE_RUNS_ENABLED=false`.
2. Configure Langfuse credentials and verify real trace delivery.
3. Verify an actual live model run, live six-scenario model evaluation and live Stop behavior. Existing policy/MCP tests do not replace these checks.
4. Configure provider spending limits and public Vercel WAF protections before public paid-model execution.
5. Complete Vercel CLI authorization, deployment/environment setup and deployed end-to-end verification.
6. Owner personally reviews/modifies the approval-token check and can explain it in the demo.
7. Owner records the required demo video, verifies sharing and submits the form manually.

## Explicit limitations

No real carrier integration/payments, automatic customer messages, billing, team provisioning, email verification, password recovery, autonomous model memory, multi-agent orchestration, agentic RAG, model routing or prompt caching. USD only; ETAs use whole days. MongoDB transaction support is required for booking. Activity/history queries are bounded. This is an assignment prototype, not production logistics software.
