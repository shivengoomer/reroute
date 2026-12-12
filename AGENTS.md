## Owner correction — 10 December 2026
Restore a public landing page and a coherent native auth journey before the private app. Remove demo/example access and seeded fixtures from the normal product; keep seeds only for internal evaluations. Replace the bulky sidebar with a compact navigation system, reuse strong older visual pieces, and use Antigravity for UI. This overrides `/` opening the app and the earlier no-landing scope. Do not remove truthful simulated-carrier disclosures or delete owner data. No reverse proxy.

# Reroute

## Current scope and authorization
The owner approved `PRODUCT_PLAN.md` on 10 December 2026 and requested implementation with Antigravity (`agy`) for UI. The app helps an operations coordinator recover a delayed shipment through verified facts, agent investigation, deterministic comparison, explicit approval and outcome verification. Read the current request, product plan, `design.md`, README and relevant code first. Explicit owner decisions override older defaults.

Work in `/Users/shivengoomer/Documents/Shiven/Coding/Internship/nebula9/reroute`. Use the separate `reroute` MongoDB database only; never access Mentora records. Preserve unrelated local changes. Public repo pushes and Vercel deployment are authorized; no reverse proxy. The owner records the video and submits the form manually.

## Product and design
Primary navigation: Overview, Recovery cases, Approvals, History. Settings and System checks are secondary. A case owns the complete journey; avoid detached consoles that lose its identity. `/` opens the app. No landing-page or truck-animation work.

Follow `design.md` for the dashboard and case intake. Use Inter, flat white panels, warm paper surfaces, and blue actions in those views. Use existing shadcn/Radix/Lucide components. Antigravity handles bounded UI assignments; review and integrate its output. No fake metrics, carrier feeds, confidence scores or live activity.

Build the smallest complete workflow with readable functions, explicit data flow and strict TypeScript. No `any`, unsafe assertions, disabled checks, unnecessary abstractions or extra dependencies. Keep existing lockfile. Validate external data with Zod. Read official docs for the installed AI SDK/MCP/Langfuse version before changing their integration.

## Architecture
One Next.js App Router app, Vercel AI SDK, Zod, real Streamable HTTP MCP, MongoDB and Langfuse. Free local PDF/text/JSON/CSV parsing first. AI extraction is optional for incomplete sources. Missing facts remain missing. Scanned PDFs require OCR/manual entry; OCR is not implemented in the app.

One product agent chooses narrow investigation tools. Use bounded routing among explicitly configured Groq/Gemini models; no unconfigured provider fallback. Server code owns integer-cent arithmetic, eligibility and ranking. Validate the structured report against policy, allow one repair, then fail closed.

Deployed functions are stateless processes: no local writes, child processes, stdio MCP or background workers. Durable business records live in MongoDB. Agent route maxDuration 240s; internal timeout 120s, step/token caps and bounded retries. Pass cancellation to model and tools; no further steps after Stop.

## Human checkpoints and safety
- Verify exact case facts/revision before analysis. Open questions block analysis; edits invalidate old verification/proposals.
- The agent can ask a focused clarification over MCP; the server persists it only for the still-current case/run.
- Analysis capability cannot book. Approval binds workspace/session/run/revision/route/exact cost/expiry; recompute prices server-side.
- Preview cannot book. Mock booking is idempotent and persisted transactionally with the receipt, case, run and audit event. Concurrent retries must create one booking.
- Verify the receipt or hold/escalation outcome before closure. Closure does not assert delivery. Reopening cannot book an already-booked shipment again.
- Treat carrier/source content as untrusted. Preserve the prompt-injection fixture and explicit over-budget escalation path.
- Native sessions, tenant isolation, role checks, version checks and safe exports are server enforced. Never print/commit secrets.
- Keep public live execution disabled until valid provider credentials, spending controls and Vercel WAF protection are configured.

## Transparency and observability
Stream concise progress, actual tool names/results/statuses and timings. No hidden reasoning, prompts or secrets. Persist bounded tool summaries for historical review. One Langfuse parent trace per run with model/tool observations, tokens and latency; redact source content. A configured integration is not proof of successful delivery.

## Verification and handoff
Run lint, strict types, targeted tests and production build. Verify policy, step/token limits, exact approval binding/tamper rejection, structured-report repair, injection protection, escalation, cancellation, tenant isolation and booking concurrency.

Run `EVAL_URL=http://localhost:3210 npm run eval -- --offline` for six real-HTTP-MCP policy scenarios; label these deterministic, not live model accuracy. Run `EVAL_URL=http://localhost:3210 npx tsx scripts/verify-saas.ts` for isolated HTTP/Mongo workflow checks. `scripts/verify-telemetry.ts` verifies a tool-only trace through Langfuse readback. Live LLM and Stop tests are separate requirements.

Provide loading/empty/error/cancelled/retry/stale/permission states. Check keyboard access, dialog focus, visible focus, contrast, reduced motion, desktop and phone widths. Keep tables within their own scroll region.

Maintain `done.md`, `REQUIREMENTS.md`, `DECISIONS.md`, and append actual AI-code corrections to `AI_LOG.md`; never invent an incident. The owner personally reviews/modifies the approval-token check for the demo. Submission requires public source, `.env.example`, working public deployment, README and a 2–5 minute face-cam video. Deadline: 15 December 2026, 10:00 PM IST. Never claim readiness with an item missing. End sessions with changed/verified/remaining/owner actions.


## Multi-user case lifecycle

Case lifecycle status is separate from transport status. Use `transitionCase` to change it and persist the audit event in the same MongoDB transaction. Registration retains native credentials. Analysts submit a completed reroute review before managers can approve, reject, or simulate a booking. Engine fallback decisions carry a visible warning. Walkthrough role switching stays in an isolated demo workspace. Staff uses the existing operator role. Staff and analysts can prepare, submit and follow up on cases. Managers also handle approval, rejection, simulated booking and shared workspace defaults. Viewers can read workspace records. Share permission rules between the UI and server.

## Workspace invitations
Managers create and revoke one-use invitation links in Settings and may switch member roles between Staff and Analyst. An invitation scopes the account to one workspace and email. Keep the token in the link fragment and store only its hash. An existing account keeps its original workspace and can switch workspaces in Settings. Resolve the active role from the database on every authenticated request. Record member and invitation changes in workspace history. Default sign-in opens the dashboard and retains explicit case and approval return links.
