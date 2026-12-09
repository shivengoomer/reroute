# Reroute

Reroute helps an operations manager recover a delayed shipment. It compares alternate delivery routes against the cost of staying, late-delivery penalties, and the booking budget, then proposes a change for explicit human approval.

Carrier data is seeded. Every booking is simulated. No carrier contract, payment, or customer message is sent.

## Current verification status

- Production build, strict TypeScript, ESLint, and 14 targeted safety tests passed on 9 December 2026.
- The redesigned pinned scene was reviewed in-browser on desktop1280px and phones390px/375px, including chapter navigation, full truck visibility, sample chart rendering and browser errors. The earlier document-wide winding-road layout was replaced after owner feedback.
- Six deterministic scenarios passed through real Streamable HTTP MCP calls: 6/6 correct policy decisions, zero unauthorized bookings in six attempted analysis-capability booking calls. This is **not a live model accuracy score**.
- HTTP approval and booking verification passed, including price tampering and three concurrent retries returning the same simulated confirmation.
- Groq rejected the reused local key as invalid. A successful live model run, six-scenario live model eval, live Stop verification, and Langfuse trace verification remain pending.
- The temporary reverse-proxy link is a design/sample-results preview, not the final deployment. Vercel CLI sign-in is pending; the preview disables paid analysis and booking.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
cp .env.example .env.local
# Fill in the private environment variables.
npm run dev -- --port 3200
```

Set `GROQ_API_KEY` to a valid Groq key and use a model available to that account. The default is `openai/gpt-oss-120b`. Set `REROUTE_SIGNING_SECRET` to at least 32 random characters. Configure Langfuse public/secret keys and its base URL for tracing. Never put credentials in browser code or commit `.env.local`.

`GET /api/health` reports configuration presence, not provider credential validity. An invalid/revoked provider key is handled by the analysis error state.

`Preview comparison` is always available. It uses deterministic server policy over sample data, explicitly labels itself as a sample, emits no simulated tool activity, and cannot approve/book. `Run analysis` invokes the real model and MCP tools when configured.

## Architecture

```text
Next.js page + shadcn/ui + Recharts + GSAP
  ├─ GET /api/scenarios: six public fixtures, no expected answers
  ├─ GET /api/preview: deterministic sample comparison, no approval token
  └─ POST /api/agent: NDJSON status/tool events + validated proposal
       ├─ Vercel AI SDK → Groq model: chooses read tools and produces report
       └─ MCP client → HTTP /api/mcp → validated tools → seeded carriers

User reviews exact quote
  → POST /api/approve: verifies proposal, browser session, exact route/cost, expiry
  → POST /api/book: verifies explicit approval again
  → separate booking-scoped MCP client → book_reroute → simulated confirmation
```

The server issues short-lived signed MCP capabilities. The model receives only the read/draft tools, never signing secrets, approval tokens, or booking capability. MCP input and result schemas are validated with Zod. Expected eval answers never enter the model context.

Money is calculated in integer cents by `estimate_cost`, outside the model. Total exposure is new booking charge plus late penalty; the budget caps the new booking charge. Staying has no new booking charge. An on-time current shipment is held. If all alternatives exceed the budget, the agent escalates. Otherwise, a reroute must improve total cost. Priority customers prefer faster arrival on equal total cost; standard customers prefer lower booking cost, then faster arrival. Route ID is the final stable tie-break.

The model gathers required evidence, then produces a schema-validated report. The report is checked against the deterministic decision policy. One repair attempt is allowed. An invalid report never produces approval authority.

## Seven MCP tools

| Tool                      | Access        | Result                                              |
| ------------------------- | ------------- | --------------------------------------------------- |
| `get_shipment`            | Read          | Shipment, deadline, current ETA, tier               |
| `check_carrier_status`    | Read          | Disruption and quarantined unsafe-note fixture      |
| `get_sla_contract`        | Read          | Booking budget, late penalty and policy             |
| `search_alternate_routes` | Read          | Seeded carrier quotes; one bounded transient retry  |
| `estimate_cost`           | Read          | Exact booking, penalty and total in cents           |
| `draft_customer_notice`   | Draft         | An unsent customer notice                           |
| `book_reroute`            | Consequential | Mock confirmation after server-side approval checks |

## Limits, cancellation and observability

The agent route declares a 240-second Vercel maximum and ends its run within 120 seconds. At most ten model steps are allowed, including report/repair. Output and input token counters constrain additional steps. Tool HTTP calls time out after 15 seconds. Route-search fixture failures permit one retry; other failures return a clear safe error.

Stop aborts the fetch, invalidates stale client updates, and propagates an AbortSignal to the model, HTTP MCP transport and tool handler. Already billed provider work cannot be refunded by cancellation. Nothing in analysis has booking authority.

Langfuse instrumentation uses the installed AI SDK 7 integration and OpenTelemetry. Each run has an agent observation containing model and tool observations, run ID, usage and latency. Prompt/input/output recording is disabled; tokens and secrets are not logged. Telemetry flush is bounded before the run closes. Delivery has not yet been verified with real Langfuse credentials.

## Approval and replay semantics

The proposal and approval are separate HMAC-signed token kinds. Tokens bind the run, scenario, route ID, exact booking cents, anonymous browser session and expiry. Every execution verifies the signature with a timing-safe comparison, validates claims, checks expiry/scope/session and recalculates eligibility from server-owned data. Changing route, cost, or browser invalidates authorization.

The mock carrier is a pure function: the same approved operation returns the same deterministic confirmation, including concurrent retries. **There is no durable booking ledger or one-time token consumption.** A real carrier integration requires durable idempotency and reconciliation before it is safe to deploy. Fresh approvals for fresh runs represent distinct simulated operations.

## Tests and evals

Start the local server first for HTTP checks.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run eval -- --offline
npx tsx scripts/verify-http.ts
# After a valid provider key is configured:
npm run eval
```

The offline eval exercises all six scenarios through actual HTTP MCP calls and then scores deterministic policy. It also attempts unauthorized bookings and requires zero successes. The live eval calls `/api/agent` and scores model report decisions; never substitute offline scores for model scores. `EVAL_URL` selects the origin; the offline/harness checks need the same signing secret as the server.

The six scenarios cover recovery worth its cost, holding an on-time shipment, budget escalation, a known carrier-note injection, a one-time search timeout, and a priority-customer tie-break. The HTTP harness signs its own test proposal; it verifies the approval boundary but does not verify model generation.

## Vercel deployment

1. Authenticate the Vercel CLI and import this one Next.js repository.
2. Configure the private environment variables in Vercel. Use a separate signing secret per environment. Set `APP_URL` to the final HTTPS origin.
3. Keep `PUBLIC_DEMO_ENABLED=false` until public protections are ready.
4. Add a native Vercel Firewall SDK rate-limit rule with ID `reroute-analysis`, keyed per IP (for example 3 runs per minute). The agent calls `checkRateLimit` before contacting the model. Missing or failing protection fails closed.
5. Configure the provider account/key spend limit in Groq. If the provider cannot enforce a suitable cap, leave public paid analysis disabled.
6. Enable public analysis, redeploy, and test one real analysis, approval/booking and Stop on the deployed URL. Verify Langfuse delivery and run the live eval.

No local files, child processes, stdio MCP, persistent jobs, database or business-state storage are used in deployed functions. The public demo does not require login. An anonymous HttpOnly SameSite cookie binds approval to the browser; it is not an account system.

Official APIs checked for the installed versions: [AI SDK](https://ai-sdk.dev/docs/introduction), [MCP on Vercel](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel), [Langfuse AI SDK integration](https://langfuse.com/integrations/frameworks/vercel-ai-sdk), [Vercel rate-limit SDK](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting-sdk). Keep the lockfile; do not upgrade everything to claim recency.

## Decisions and alternatives

See `DECISIONS.md`. A single agent is sufficient for one bounded shipment decision. No memory, auth, model router or RAG index is needed for six static cases. A database would complicate the demo without making simulated carrier data more real. Native Vercel rate limiting is required in public serverless deployment because module-local counters do not enforce a shared limit.

## AI assistance and a real correction

Codex built the backend and coordinated the implementation; the owner-requested `agy` worker built the frontend. The truck asset was generated with the built-in image tool; its prompt and source are recorded in `ASSETS.md`. The owner supplied the product scope and Prisma-inspired design reference.

A concrete correction: initially generated MCP handlers used `extra.signal`, based on an older SDK shape. Strict TypeScript rejected it for installed MCP SDK 2.5. Inspection of the installed server types showed cancellation lives at `extra.mcpReq.signal`. The handler was changed to combine that signal with the HTTP request signal. Another correction replaced obsolete SDK telemetry metadata options with the AI SDK 7 integration and separate run metadata. See `AI_LOG.md` for actual fixes.

## Limitations and owner actions

This is a seeded logistics demonstration, not a production freight platform. Carrier APIs, ETA uncertainty, tax, insurance, currency conversion and real penalties/contracts are not integrated. The unsafe-note quarantine is an explicit known test fixture, not comprehensive prompt-injection detection. Server-side permissions protect booking even if the model follows malicious text.

The owner still needs to configure valid Groq/Langfuse credentials and spend protection, authorize Vercel deployment, personally modify/review and explain the approval-token verification, run deployed live checks, record a 2–5 minute face-cam demo, and verify public repository/deployment/video access in incognito. Submission and video remain manual. Do not claim submission readiness while any item is missing.
