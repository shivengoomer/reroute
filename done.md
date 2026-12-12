# Reroute — implementation record

Updated: 10 December 2026. Records actual implementation and verification. This is not a submission-readiness claim.

## Workspace UX pass — 11 December 2026

The overview leads with active cases and their next action. The case checklist shows the actual quotes before verification. Confirming saved facts opens the choice to run a rule-based comparison or an AI investigation. Approval screens identify who can approve, and case closure describes the verified recovery outcome. Intake puts focus on the extracted facts after preparing or resuming a draft. History, settings, checks and recorded evaluations explain their purpose and link back to the relevant workflow. The mobile workspace uses a slide-out drawer with large main destinations, a visible Close control and a separate tools group.

The landing page also has a theme-matched mobile drawer with section links and session-aware sign-in or workspace access.

The workspace and landing header share the same route logo. Practice cases can be loaded from Recovery cases. They use fictional counterparties, carry their own guidance, and begin at fact verification. Loading them again preserves existing progress.

## Shipment-first workspace

The overview describes the decision Reroute helps make and opens either intake or a prepared walkthrough. Intake saves verified facts before offering two comparison methods. The case leads with the next action and decision. AI tool details remain available under the evidence disclosure. Research references are recorded in DECISIONS.md.

## Latest verification — 10 December 2026

See [WORKFLOW_VERIFICATION.md](WORKFLOW_VERIFICATION.md) for current evidence. The app has a public landing page, native auth and a private workspace; public demo/seeded scenario access is removed. Google/email delivery are deferred at the owner's request. The current suite has 58 passing tests, real HTTP/Mongo approval/closure checks, successful Langfuse tool-trace readback, live OSRM and correctly labeled cached Open-Meteo data. Groq still rejects the configured key with HTTP 401 `invalid_api_key`; successful LLM generation and live-model Stop remain unverified. Road/weather application paths now return unavailable rather than fixtures, and map preset prices/savings were removed. Earlier entries below describe historical implementation stages where they differ.

## Product and approved flow

A case-centered shipment recovery SaaS for an operations coordinator:

**Import → correct missing facts → human verification → investigation/comparison → decision review → exact quote approval → simulated booking → human outcome verification → closure.**

Hold/escalation decisions skip booking; the workflow labels approval “not needed”. Closure verifies the decision or mock receipt, not delivery. Source data and customer notices cannot trigger booking or sends.

The owner approved PRODUCT_PLAN.md. Antigravity generated the new application shell, Overview, Recovery Cases, Case Workspace and History components in bounded assignments. Codex reviewed/corrected and connected them to the services. No landing-page work or reverse proxy was added.

## SaaS pages and UX

- `/` → `/dashboard`: Overview with actual workspace counts, prioritized next human actions, recent cases and outcomes. Private workspaces start empty.
- `/cases`: search by reference/customer/lane; filter workflow stages; desktop table and mobile case cards. Closed/archived cases are discoverable through filters/History.
- `/cases/[id]`: stable case header, Facts → Investigation → Decision → Approval → Outcome progress, current human checkpoint, fact editing, source review, persistent investigation tab and case-specific activity.
- `/intake`: paste/upload supported source, local parsing, saved drafts, source excerpts, missing/invalid facts, editable quotes, explicit verification and comparison handoff.
- `/approvals`: eligible live proposals; review returns to the same case with evidence and the exact quote. No detached one-click booking.
- `/history`: verified outcomes, investigation attempts and audit events.
- `/settings`: saved workspace defaults; `/checks`: configuration and connection checks; `/evals`: recorded policy results, visibly distinguished from live evaluation.
- Native sign-in/registration and durable private sessions. Legacy `/shipments`, details, `/console`, `/runs` and `/activity` links remain usable; old shipment details redirect to the case workspace.

Shared Antigravity UI follows the supplied Slack-inspired Inter/aubergine/lavender system with shadcn/Radix/Lucide, consistent cards/actions, mobile navigation, empty/loading/error/stale/cancelled/retry/permission states and visible mode labels. Tables scroll inside their container; phone case cards retain the main action.

## Intake and parser-first automation

- Free local parsing for labeled text, JSON and quoted CSV; local PDF text extraction with `unpdf`.
- Bounded file size (2 MB), PDF pages (12), source length (16,000 characters), route count and validated values.
- Local parsing runs first even when optional AI assist is selected; a complete source bypasses the model entirely.
- Incomplete fields remain blank. JSON authority fields are ignored; contradictory source values require a person.
- Optional routed AI extraction is schema/source-evidence checked. No invented budget, ETA or quote is accepted as verified.
- Exact decimal-to-cent conversion; money calculations stay in code.
- Draft corrections have version checks. Verification freezes/converts one draft into one verified case; concurrent confirmation produces one shipment.
- Scanned PDF OCR is not implemented. Empty text produces a clear paste/manual-entry path.

## Agent, LLM and real MCP

- One product agent orchestrated with Vercel AI SDK. The model chooses narrow investigation tools; required evidence is checked before report generation.
- Real Streamable HTTP MCP client → `/api/mcp`; not just local functions labeled MCP.
- Eight validated tools: shipment, carrier status, SLA contract, alternate routes, deterministic cost estimation, draft notice, clarification request and mock booking.
- The agent's tool set excludes booking. A clarification can pause only its current saved case/run; it cannot create approval authority.
- Task-specific configured provider/model routing: Groq preferred, optional Gemini, at most one eligible fallback. Schema/policy failures and cancellation do not trigger a provider cascade.
- Server policy computes hold/reroute/escalation with integer cents, penalties, budget and deterministic tie-breaks.
- Zod report output, one repair attempt and server policy comparison; contradictory results fail closed.
- Carrier-note injection fixture quarantined; failed tool calls have bounded retry and actionable errors.
- NDJSON progress, actual tool names/results/timings, Stop propagation, run timeout and step/token caps.
- Saved historical tool summaries remain readable without reauthorizing stale proposals. Automatic-run navigation intent is consumed once.
- Only one current investigation per case; superseded or changed-case results cannot authorize booking.

## Human verification and approval safety

- Destination, deadline, budget/penalties and quotes verified against the exact case revision before analysis.
- Clarification blocks analysis/booking; answer is followed by renewed fact verification.
- Edits invalidate verification and older proposals.
- Server checks workspace, role, session, run, revision, route, exact cost and expiry. HMAC tokens are checked against recomputed quotes.
- Deterministic previews cannot book.
- MongoDB transaction records booking, shipment, run and audit event together. Bounded conflict retries return the same confirmation.
- Outcome closure requires a persisted receipt or matching completed hold/escalation decision, explicit checklist, note, actor and timestamp.
- Reopening preserves booking history; an already-booked case cannot book again.

## Native accounts and storage

- Separate `reroute` MongoDB database; workspace-scoped shipments, runs, drafts, audit records, approvals, bookings and settings.
- Salted scrypt passwords (12+ characters); hashed opaque sessions; HttpOnly/SameSite cookies, HTTPS Secure, expiration and logout revocation.
- Server-side tenant/role checks and optimistic versions; safe CSV export and local-only auth redirects.
- MongoDB Compass is optional; `.env.local` needs a MongoDB connection URI.
- Email verification, password recovery, invitations and production identity hardening are not implemented.

## Observability

Langfuse parent run/tool/model instrumentation, token and latency fields, source input/output redaction and bounded serverless flush. Keys and trace authentication are configured.

Verified a **tool-only** smoke trace: one parent plus two real MCP tool observations were delivered to Langfuse and read back through Observations API v2. This did not invoke an LLM and does not establish successful model-token tracing.

## Verification actually completed

- 40 targeted tests passed: policy, inclusive budget/tie-breaks, money, step/token limits, approval tamper/session/scope/expiry, forbidden analysis booking, report repair, injection, abort/retry, auth, safe exports/redirects, intake parsing, human gates, routing and case-stage behavior.
- Strict TypeScript, ESLint and production build passed.
- Six deterministic scenarios through real HTTP MCP: **6/6 correct; zero unauthorized bookings**. `src/evals/results.json` contains measured offline results; this is not a live LLM accuracy score.
- Real localhost HTTP/Mongo integration passed: native registration/session revocation, isolation, CRUD/version conflicts, unverified analysis rejection, real PDF parsing with zero AI usage, missing-budget intake, concurrent confirmation, MCP clarification and saved pause, duplicate investigation rejection, stale/tampered/role-restricted approval, real MCP mock booking, three concurrent retries → one booking/audit event, settings, closure and reopening.
- Integration authorization reports are synthetic harness inputs, explicitly not LLM-generated reports. Harness records are isolated and cleaned up.
- Browser verified: local parse → missing budget stays blank → manual correction → human fact confirmation → automatic deterministic comparison → over-budget escalation → human outcome checklist/note → closed case → History. Desktop and 390px phone layouts, mobile navigation and no horizontal page overflow checked. No browser console errors in that review.
- Disposable browser-test account/workspace was signed out and removed; owner records were preserved.
- Groq credential probe: **HTTP 401**. Gemini not configured. Live execution remains disabled.
- Langfuse authentication: **HTTP 200**; tool-only trace delivery/readback passed.

## Local review and repository

App available locally at `http://localhost:3210`. No reverse proxy or public review tunnel is provided. Earlier temporary tunnel URLs are withdrawn and should not be used.

Repository: https://github.com/shivengoomer/reroute
Working branch: `codex/reroute-saas`.

Unrelated landing/React Bits experiments are preserved outside this implementation's scope.

## Documentation

PRODUCT_PLAN.md, PLAN.md, AGENTS.md, README.md, REQUIREMENTS.md, DECISIONS.md, AI_LOG.md and `.env.example` describe current scope, decisions, setup and actual limitations. REQUIREMENTS.md maps every mandatory engineering expectation and submission deliverable from PDF pages 5–8.

## Remaining before submission

1. Replace the rejected Groq key or configure a valid Gemini route. Enable live execution only after spending/rate controls are ready.
2. Verify real LLM-chosen tool calls, structured output/repair, live Stop, live six-scenario evaluation and model token/latency observations.
3. Configure/authorize Vercel deployment, deploy and test the core journey, approval and Stop on the actual public URL. Localhost does not satisfy the PDF deployment requirement.
4. Owner personally reviews/modifies the approval-token verifier and rehearses explaining it.
5. Owner records the 2–5 minute face-cam demo, sets Drive link to Anyone with the link — Viewer, verifies links, and submits the form.

Deadline: 15 December 2026, 10:00 PM IST. The live deployment and face-cam video are mandatory; submission is not complete.

## Approval queue check — 10 December 2026
- Fixed stale workspace data overriding the fresh approval queue response; workspace changes refresh the queue.
- Actual database check: one case, eight completed preview runs, three failed live runs, zero awaiting approvals. No owner records modified.
- Updated Groq credential still returns HTTP 401 `invalid_api_key`; a successful live recommendation remains blocked.

## Landing films, sound and LineSpiral — 10 December 2026
- Integrated all three owner-generated films: hero recovery team, route comparison and human approval. Optimized silent desktop/mobile copies and local poster frames; originals preserved.
- Visible films autoplay and loop; offscreen/hidden pages pause playback. Added a gentle hero zoom and retained reduced-motion stills. Removed every decorative video Play/Pause overlay as requested.
- Added optional quiet original Web Audio music and interaction tones. Starts only after Sound on, stops when disabled and suspends in hidden tabs.
- Integrated the supplied React Bits LineSpiral with sand/sage/clay colors, light mode, slow motion, edge fading, one-times pixel ratio, cursor response, no click bursts and reduced-motion support. No dependency added.
- Browser verified all three video sources and loop flags, source selection for 390px mobile, zero horizontal overflow, zero pause controls, real sound-toggle state changes and no console errors in the corrected preview. Verified the example budget escalation interaction.
- Strict TypeScript and changed-file lint passed; 58 regression tests passed before the final background-only change. Production build verification recorded in the session.
- Preview: http://localhost:3000/ . No reverse proxy or form submission.

- Hero headline: italic serif emphasis on “clear” with a warm ochre hand-drawn SVG underline; no new dependency or font download.

## Multi-user recovery workflow · 12 December 2026

- Added audited case transitions, carrier-email intake with source evidence, guarded AI review with an integer-cent calculator fallback, and server-enforced analyst-to-manager approval.
- Added lifecycle metrics, a demo workspace isolated from operational cases, and a Rotterdam-to-Munich walkthrough. Landing page code was outside this change.
- Verified the browser walkthrough through simulated booking and History, live Groq intake through human confirmation, and HTTP cancellation with zero bookings.

## Dashboard map and manager handoff audit · 12 December 2026

- The route map lists every saved case with corridor, status, and text filters. Selecting a case shows the current route and all saved quotes with late fees and budget fit.
- Settings shows the signed-in account role and includes an analyst and manager workflow guide.
- Proposals stay in the database-backed approval queue while the case facts are current. Submission records the analyst and timestamp. A saved manager approval can resume a simulated booking after an interruption.

## Dashboard and case intake design

- Applied the supplied paper-and-blue design reference to the dashboard and intake, with the existing Reroute buttons.
- The dashboard now explains the next action and groups the map, case queue, and pipeline on a shared grid.
- Intake separates pasted updates from uploads and shows progress from the source through draft verification. Motion follows reduced-motion preferences.

## Mobile workflow and manager review · 12 December 2026

- Put the exact quote, ETA and review action ahead of evidence in Approvals. Managers decide from the submitted case and record a reason when rejecting. Staff and analysts can track submissions.
- Brought dashboard actions and case search above supporting content on mobile. Kept Prepare draft in reach during intake and removed the repeated Booked label from the case header.
- Enforced manager-only sign-off, booking and shared defaults on the server. Verified the live analyst-to-manager handoff, rejection, and mobile intake in an isolated walkthrough. HTTP integration checks exercised role restrictions and idempotent simulated booking.

## Workspace invitations and appearance · 12 December 2026

- Managers can create, replace, and revoke email-bound invitation links from Settings and change Staff and Analyst roles. Existing accounts keep their original workspace and can switch workspaces from Settings.
- Verified two native test accounts in one workspace through live AI/MCP review, analyst submission, manager approval, and simulated booking. The audit trail records both actors. Also verified invitation registration, role changes, wrong-email rejection, link reuse and revocation.
- Dark mode persists across reloads. Normal sign-in goes to the dashboard, and case or Approvals deep links retain their destination.

## Invitation account switching · 13 December 2026

- Invitation pages offer the Google account chooser, password sign-in, and email account creation independently. A signed-in user can switch to the invited Google account or explicitly sign out to create a new account.
- Google invite sign-in checks the provider-verified email against the invitation before changing the login. The invitation remains available on return and is consumed after explicit acceptance.
