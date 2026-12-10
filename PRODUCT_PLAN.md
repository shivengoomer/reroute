# Reroute: product and implementation plan

Updated: 10 December 2026. Status: owner approved; implementation authorized. This is a plan, not a completion record.

## 1. Product purpose

Reroute helps an operations coordinator turn a delayed shipment update into an evidence-backed recovery decision, then obtain approval and verify the resulting action.

The first user is a coordinator at a small distributor or logistics team who currently copies carrier updates and quotes between email and spreadsheets. They understand shipments, but should not need to understand prompts, MCP, model selection or token budgets to use the product.

The job is: “This shipment will miss its deadline. What should we do, what will it cost, and who must confirm it?”

Success means a case ends with a defensible hold, escalation, or approved simulated reroute, with a traceable record of facts, evidence, approval and outcome verification. A recommendation alone is not completion.

Scope: one shipment per case, manually supplied or seeded carrier quotes, USD, whole-day ETAs, one workspace. Carrier booking is simulated and customer notices remain drafts. No real freight marketplace, tracking feed, payments, automatic email or claim of delivery.

## 2. Product structure

The case is the main unit of work. A shipment is its underlying business record; a run is an attempt to investigate that case. Neither should require the user to navigate a separate product.

Primary navigation:

| Page | User question | Contents and main action |
|---|---|---|
| Overview | What needs my attention? | Prioritized actionable cases, waiting approvals, unresolved questions, recent outcomes. Primary action: New recovery case. Only show counts derived from stored records. |
| Recovery cases | Where is this shipment in the process? | Searchable case queue; filters for needs information, ready, investigating, awaiting approval, needs outcome verification and closed. Open the case at its next unfinished step. |
| Approvals | What am I being asked to authorize? | Exact route, quote, ETA, expected penalty and total, hold baseline, risks and freshness. Approve or reject with server-side permission enforcement. Links return to the same case. |
| History | What happened and why? | Case outcomes, prior investigation attempts, cancellations and audit events. Filterable records, not separate competing Run History and Activity sections. |

Secondary navigation: Settings (workspace defaults and account) and System checks (provider/MCP/database/telemetry readiness and recorded evaluations). Technical checks belong here, not in the coordinator's default workflow.

Existing routes can remain working while navigation is simplified. `/intake`, `/console`, `/runs`, `/activity` and `/evals` become contextual destinations or sections; do not remove routes before preserving existing links and data. A route migration is not required to establish the product model.

No landing page, truck animation or reverse proxy work.

## 3. Case workspace

One stable case identity and a visible next action throughout:

- Header: shipment reference, origin → destination, current stage, customer, deadline and saved/unsaved state.
- Progress: Facts → Investigation → Decision → Approval → Outcome. Hold and escalation skip booking approval; they still require outcome acknowledgement.
- Main area: the current task, followed by the decision and its evidence when available. Keep one visually dominant action for the current stage.
- Supporting panel: verified facts, source excerpts, budget/SLA terms and outstanding questions. Collapsible on small screens.
- Activity section: concise tool calls, results, timing and action receipts. Expand technical details on demand; never show private reasoning or hidden prompts.

The decision view leads with “Reroute via …”, “Keep the current route”, or “Escalate: no option fits the budget”. Show the reason and next action before detailed analysis. Comparison table: booking price, ETA, late days, penalty, total exposure and eligibility; include holding the shipment as the baseline. A small cost breakdown chart supports the table. Do not display invented confidence percentages or projected savings as realized savings.

## 4. End-to-end flow and human gates

| Stage | Automation | Human responsibility | Exit condition |
|---|---|---|---|
| Create | Accept pasted carrier update, supported document or manual entry; save a draft | Supply the update and candidate quotes | Draft exists with source attribution |
| Extract | Free local text/JSON/CSV/PDF extraction first; optional configured AI for unresolved unstructured content | Correct missing or ambiguous fields | Required fields valid; missing facts remain explicitly missing |
| Verify facts | Highlight missing budget, deadline, quote or contradictions | Verify destination, deadline, budget, penalties and quotes against the source | Explicit verification bound to the exact case revision |
| Investigate | One agent chooses narrow read tools through MCP, gathers shipment/status/SLA/routes, asks for deterministic estimates, produces a validated report | Answer a focused clarification if evidence is insufficient; may Stop | Valid evidence-backed report, explicit escalation, cancellation or actionable error |
| Review | Render route table, costs, evidence, risks and notice draft | Review recommendation; correct facts or choose a permitted next action | Hold/escalation acknowledged, or exact reroute sent for approval |
| Approve | Server recomputes eligibility and signs exact run/revision/route/cost/expiry | Explicitly approve or reject the displayed quote | Authorized approval or recorded rejection; no implicit approval |
| Execute | Verify token and permissions; idempotent mock booking | Review booking result | Persisted mock receipt or clear recoverable failure |
| Verify outcome | Present receipt, action details and draft notice | Verify the recorded outcome and add a note; acknowledge no automatic notice was sent | Closed case with actor, time, disposition and evidence |

Budget failure is an escalation, never permission to exceed the cap. The demo does not provide an increase-budget override shortcut; changing budget requires editing and reverifying facts, then a new analysis.

A clarification appears inside the case as a specific question with an answer field. It is not a fictional message sent to a carrier. The case waits until the user supplies and verifies the missing information.

“Closed” means the recovery decision/action was verified. It does not mean the shipment arrived or the SLA was met.

## 5. AI boundary and routing

Use the least expensive reliable mechanism for each task:

1. File/text parser extracts available text locally; deterministic parsers handle supported labels, JSON and CSV. Scanned PDFs require a clear unsupported/OCR/manual-entry path; do not claim OCR exists.
2. Optional AI extraction only helps when local parsing is incomplete. Preserve source quotes and missing-field indicators; never invent a budget, ETA or carrier quote. Human verification remains mandatory.
3. One tool-calling investigation agent uses the real HTTP MCP boundary. It chooses the next read tool based on missing evidence and can ask for clarification. This is the meaningful agentic feature.
4. Cost arithmetic, eligibility, ranking and approval authority live in server code. The model explains the deterministic result and drafts a notice; schema and policy guards reject contradictory reports.
5. Route among explicitly configured providers/models. Use task-specific configured defaults and at most one eligible fallback for access/rate/network failures. Never fall back to an unconfigured provider, bypass a policy error or silently call paid services.
6. Stop propagates cancellation to model and tools. A retry is a new investigation attempt; booking retries return the same receipt.

Groq remains the preferred configured provider; Gemini is optional when valid credentials and a supported model ID are supplied. Do not describe provider inference as free: local parsers avoid inference charges; provider availability, quotas and billing depend on the owner's account. Users see “Extract locally” / “Use AI assistance” and “Compare deterministically” / “Run AI investigation”, with honest mode labels.

In the case, AI integration is visible through its investigation status, actual tool activity, evidence and generated report. Model/provider, token usage and latency belong in expandable run details. A decorative chatbot or AI badge is not a substitute for this workflow.

## 6. State and safety rules

Separate the business case stage, investigation status and booking status. A cancelled or failed run does not erase verified facts or close a case. A saved historical recommendation is not necessarily the current eligible proposal.

- Edits and unresolved clarification invalidate verification and pending approval for the old revision.
- A new run cannot start until required facts are verified; a closed case must be intentionally reopened.
- Analysis tools have no booking permission. Approval is a separate server-controlled capability.
- Only an eligible live proposal can enter the booking queue; deterministic preview is clearly labeled and cannot book.
- Rejection changes no carrier state; show a reason and the path to revise/reanalyse.
- Booking failure with an uncertain result must reconcile the existing booking identity before retrying; never generate a fresh booking to hide a failure.
- Booking completion and case closure are separate actions. Reopening a booked case cannot book it again.
- Tenant isolation, role checks, optimistic revision checks, bounded retries, token/step/time caps and redacted audit records apply on the server.
- Treat source text and carrier notes as untrusted data. Flag the injection fixture, ignore its instruction and preserve the legitimate facts.

## 7. Antigravity UI brief

Antigravity (`agy`) owns the UI planning and implementation work. The owner approved implementation. Give Antigravity bounded page tasks against this plan and `design.md`; review its code and integration here.

Use the supplied Slack-inspired system: Inter, aubergine primary, warm neutral canvas, lavender secondary actions, white cards with 16px corners, restrained borders and 4px form fields. Reuse shadcn/Radix components and Lucide icons. Avoid adding a second design system.

Recommended components: shared app shell/sidebar, breadcrumbs, Button, Card, Table, Tabs for case sections, Badge, Alert, Skeleton, Accordion for source/evidence, Dialog for exact-quote approval, DropdownMenu for secondary actions, labeled form controls and contextual error messages. Use full pages for complex fact editing; do not bury it in a drawer.

Every page needs a meaningful empty state, loading skeleton, recoverable error, permission state and clear next action. Case/run views additionally need running, stopped, retrying and stale-proposal states. Keep monetary columns aligned. Tables scroll within their own region on phones; actions and status remain visible. Maintain keyboard navigation, dialog focus, visible focus indicators, readable contrast and reduced motion.

## 8. Assignment coverage

The supplied technical-expectations screenshots require tool calling with validation/limits, MCP, orchestration, structured outputs, observability, guardrails, streamed progress/Stop, transparency, human approval and usable error/retry states. These map to the investigation and human gates above.

Optional features are not mandatory: no multi-agent system, RAG, long-term agent memory or prompt caching without an actual need. Saved cases and history provide product continuity; do not mislabel database persistence as agentic memory. Routing is included because the owner explicitly requested it.

Verification must demonstrate a real MCP call and a real model run separately from a deterministic preview. Record actual provider usage and trace delivery; configured code alone is not proof.

## 9. Implementation order after planning

1. **Reconcile current code:** map existing routes/data to this case model. Preserve working auth, Mongo isolation, policy, MCP and booking transactions. Identify gaps before writing new components.
2. **One complete case journey:** intake → fact verification → deterministic comparison → acknowledged hold/escalation closure. Make this coherent before polishing every page.
3. **AI investigation:** live tools, structured report, clarification, cancellation, bounded routing and evidence. Validate actual provider credentials; no simulated activity presented as live AI.
4. **Approval and mock execution:** exact-quote review, reject, stale-token handling, idempotent booking and outcome verification in the same case.
5. **Antigravity UI pass:** build/reconcile the shared shell and case workspace first, then Overview, queue, approvals and unified history. Secondary settings/checks last. Review mobile and desktop screenshots per slice.
6. **Verification and handoff:** targeted tests, real HTTP/Mongo integration, six seeded policy/MCP evaluations, live model/Stop/trace checks when configured, production build, documentation and deployment checks. No reverse proxy. Owner handles video/form.

Do not rewrite the app wholesale or introduce CRM, billing, teams, carrier discovery or live tracking to make it look more complete.

## 10. Acceptance journeys

- Happy path: supplied facts → human verifies → live AI evidence → exact approval → one mock receipt → human verifies outcome → closed record.
- Missing budget: parse → highlight missing field → user supplies value → verifies → investigation unlocks. No guessed defaults.
- All routes over cap: visible escalation → no booking control → user records escalation outcome.
- Safe hold: current route is preferable → rationale and comparison → acknowledged hold → close without fake booking.
- Edit after analysis: former proposal visibly stale; approval rejected server-side until reverification/reanalysis.
- Stop/retry: running attempt stops, no further tool steps; retry cannot duplicate a booking.
- Provider outage: bounded eligible fallback or clear failure; saved facts remain available and preview stays labeled.
- Injection: malicious carrier note flagged and ignored; ordinary policy still applies.
- Isolation/concurrency: another workspace cannot access the case; concurrent confirmations produce one booking.

## 11. Current evidence and remaining gaps

Existing work includes native auth, separate Mongo workspace storage, shipment CRUD, policy comparison, MCP, approvals, history and checks. Recent uncommitted work adds intake/local parsers, workflow checkpoints and configured model routing. It must be reconciled and reviewed, not declared final based on presence of files.

Current verification reports 40 unit tests and a real HTTP/Mongo integration harness, including PDF local parsing and concurrent confirmations. This planning pass does not rerun those checks. Actual Groq access previously returned HTTP 401; live generation remains unverified. Langfuse authentication and a tool-only parent trace with two real MCP tool observations were delivered and read back successfully. Deployment remains pending. Production identity features such as account recovery/email verification are also outside the current completed prototype.

The original PDF has no selectable text. All eight pages were subsequently read using local macOS OCR; REQUIREMENTS.md maps pages 5–8 to implementation and remaining evidence.

## 12. Antigravity planning review

Antigravity completed a prompt-only, read-only UX critique on 10 December 2026; no UI code was changed. Its initial file-inspection attempt was denied in headless mode, so the successful review used the product and design context supplied directly. It did not independently inspect the implementation.

Accepted recommendations:
- New Recovery Case is an entry action on Overview and Recovery Cases, not a permanent Intake navigation item.
- Approvals is a triage queue opening the full case decision/approval view, not a detached one-click booking list.
- Keep the detailed machine states internally but group them into a short progress indicator.
- Keep task content dominant; collapse execution details and supporting evidence when they are not needed.
- Make stale facts/quotes and in-flight actions visible; block duplicate or invalid actions server-side.

Reviewed corrections to the critique: closing a simulated booking must never ask the user to certify delivery; no automatic or claimed external notice sending; escalation must not offer an unsupported hold/budget override; estimated cost differences are not realized savings. No fabricated SLA countdown or quote lifetime beyond the stored timestamps/token expiry. Preserve the five-phase indicator proposed here unless a later wireframe demonstrates a clearer grouping.

Next handoff to Antigravity: a bounded case-workspace wireframe and component map against this plan, then reviewed implementation slices. Do not replace all pages in one unreviewed generation.
