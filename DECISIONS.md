# Decisions

## One bounded agent

Chosen: a single Groq-backed Vercel AI SDK workflow.
Alternatives: multiple agents, a generic chat interface, custom orchestration.
Why: one shipment needs evidence gathering and one constrained decision, not competing personas.
Trade-off: evidence gathering must finish within a deliberately small step budget.

## Real MCP HTTP boundary

Chosen: same-app stateless MCP HTTP endpoint and an actual MCP client.
Alternatives: direct function calls, stdio subprocess server.
Why: demonstrates interoperable tools and works in Vercel functions.
Trade-off: extra HTTP round trips and independent capability verification.

## Deterministic cost and eligibility

Chosen: integer-cent server calculations and policy validation of model reports.
Alternatives: ask the model to calculate or accept its decision without checks.
Why: prices and approval boundaries must be explainable and reproducible.
Trade-off: this product deliberately constrains decisions to an explicit policy.

## No business database

Chosen: static scenario data, signed short-lived approval tokens, pure simulated booking.
Alternatives: persistent database and real carrier integration.
Why: the requested smallest complete demonstration does not need account or shipment storage.
Trade-off: no durable booking history or consumed-token ledger. Real carriers require durable idempotency.

## Public protection belongs at the platform boundary

Chosen: Vercel Firewall SDK per-IP rule, application step/time/token caps, provider spend cap.
Alternatives: an in-memory Map counter, Redis solely for the demo.
Why: stateless instances cannot share a module-local counter.
Trade-off: the native rule and provider cap must be configured before enabling paid public runs.

## Transparent offline preview

Chosen: a separate deterministic preview endpoint with no tokens or simulated activity.
Alternatives: hide the results entirely without credentials, or show a canned run as live.
Why: the owner can review the design and charts on a phone while live credentials are unavailable.
Trade-off: preview does not verify agent quality or consequential execution.

## Visual identity

Chosen: the owner's white paper/card system, black pills, restrained cyan/yellow/coral accents, Sora and Inter, generated truck with GSAP scroll journey.
Alternatives: generic dark AI dashboard, heavy 3D rendering stack.
Why: strong logistics identity without complex runtime rendering or decorative UI clutter.
Trade-off: a raster truck has a fixed view; the animation should keep it upright and responsive.

## Reference-led pinned story
Chosen: one coherent full-screen truck/port scene with a single scrubbed timeline, deliberate chapter transitions and reading holds, then normal document flow into the workspace.
Alternatives: the earlier small truck following a document-wide curved route between feature cards.
Why: owner feedback and direct review of OTTO and Autopilot showed that scale, composition and pacing mattered more than covering the entire page with a moving object.
Trade-off: this is layered original raster artwork, not a live3D model; depth comes from scale and parallax. A skip link and static reduced-motion/short-landscape layout preserve access to the actual application.

## Operator authentication & scroll-driven route indicator
Chosen: stateless HMAC-signed `HttpOnly` cookie sessions (`/login`, `/auth`, `/api/auth/*`) with seeded demo operator/manager accounts and registration, plus a fixed left-edge CSS `animation-timeline: scroll(root)` inline SVG truck and dashed road (`ScrollTruckTrack`) with a GSAP `ScrollTrigger` fallback under `@supports not (animation-timeline: scroll())`.
Alternatives: external database/OAuth provider, or pinned full-screen scroll-jacked hero sections.
Why: requested by the owner while keeping the deployment database-free and preserving normal document scroll, reduced-motion accessibility, and mobile gutter clearance.
Trade-off: registered accounts live in process memory per serverless instance (while the signed session cookie remains valid across requests).

## Operational SaaS and component hierarchy — 9 Dec 2026
Chosen: the app opens on a task-oriented dashboard with shadcn Card, Tabs, Table, Button, Dialog and form primitives, Radix interactions, Recharts, and Lucide icons. Sidebar groups separate daily operations, history, and configuration.
Alternatives: continue the decorative scroll landing, or add another visual component framework.
Why: the owner stopped landing work and asked for a complete SaaS that makes the shipment recovery workflow understandable. Existing libraries provide a consistent interaction system without another dependency.
Trade-off: the dashboard shows honest current-state exposure, not invented historical trends; live provider/trace checks remain separately configured.

## Durable workspace state and transactional approval
Chosen: separate reroute MongoDB database, native opaque sessions, workspace-scoped queries and transactions for booking plus its audit record.
Alternatives: in-memory accounts/stateless preview only; a separate auth provider.
Why: the owner explicitly requested native accounts and durable SaaS records. Native session revocation and immutable shipment revisions prevent stale or cross-workspace approvals.
Trade-off: replica-set transaction support is required. Password recovery and email verification are not implemented.

## Owner-supplied visual replacement — 9 Dec 2026
Chosen: Inter, aubergine actions/statistics, lavender secondary controls, neutral transactional pages, a restrained recovery entry atmosphere, and phone-specific shipment cards.
Alternatives: retain the earlier multi-accent boxed dashboard or introduce another component framework.
Why: the owner explicitly replaced the visual brief. The redesign reduces competing cards and makes shipment actions reachable on phones without horizontal table scrolling. Existing shadcn/Radix primitives remain the interaction foundation.
Trade-off: wide comparison tables still scroll where side-by-side financial values matter. Marketing reference sections are adapted to the app rather than reproduced as landing content.


## 2026-12-10 Case-centered workspace
Chosen: four main destinations with one case owning facts, investigation, approval and verified outcome.
Alternatives: separate intake/console/run/activity products, or one generic chatbot.
Why: the coordinator can follow one shipment without reconstructing context. Antigravity generated bounded UI slices; existing services remain authoritative.
Trade-off: legacy routes remain available for compatibility; the data model still stores shipments and runs separately.

## 2026-12-10 Local parsers before configured model routing
Chosen: local PDF/text/JSON/CSV parsing, optional evidence-bound AI extraction, then task-specific configured Groq/Gemini routing with at most one eligible fallback.
Alternatives: one model for every upload; a paid gateway; an unrestricted provider cascade.
Why: avoid unnecessary inference and preserve explicit missing facts. The owner requested automatic provider/model routing rather than OpenRouter.
Trade-off: labeled formats work best; scanned PDFs need manual text/OCR outside this app. Provider availability still depends on credentials and quotas.

## 2026-12-10 Human clarification and closure
Chosen: a narrow MCP clarification tool returns a question; the server transaction persists the pause only for the current saved case/run. Facts are reverified before a new attempt. Closure separately verifies the receipt or hold/escalation handoff.
Alternatives: let the model invent missing facts, treat a report as completion, or equate a mock booking with delivery.
Why: preserve ownership of facts and consequential actions; ensure complete workflow without false claims.
Trade-off: deliberate human checkpoints add steps. One active investigation per case avoids contradictory approvals; superseded results cannot authorize a booking.

## Landing media and background
Chosen: local optimized MP4 films with mobile variants, CSS hero zoom, an opt-in original Web Audio phrase, and the owner's supplied React Bits LineSpiral.
Alternatives: extracting large frame sequences, an external video host, or loading a full animation library.
Why: the three desktop films total about 1.9 MB, the page can keep real text and interactive budget controls, and no extra service or dependency is needed. Palette and motion were reviewed with Antigravity.
Trade-off: source clips restart at their native boundaries; looping is not claimed to be seamless. Reduced-motion users see posters. WebGL absence leaves the warm static hero atmosphere. Visible video overlays were removed at the owner's explicit request.

## Start with the shipment exception

The dashboard offers a new case and a one-click walkthrough. Intake calls out the facts a coordinator needs to bring. Inside a case, cost comparison and AI review are separate actions with clear outcomes. Manager approval and outcome verification stay on the same case. Tool details remain available in an expandable section.

[project44 exception resolution](https://support.project44.com/hc/en-us/articles/4879180566941-How-to-Solve-an-Exception) informed the review, action, and resolution sequence. [Flexport shipment details](https://www.flexport.com/videos/shipment-details/) informed plain-language status and making the responsible person’s next action visible.

## Separate case and transport status

A case status records progress through human verification, analysis and approval. Transport status describes the shipment. A single MongoDB transaction updates case status and appends the actor and timestamp to History. Existing shipments derive their starting case status from saved workflow records.

## Isolated demo role handoff

The walkthrough uses native sessions and creates a separate workspace for each visitor. Only the walkthrough provides a switch to its demo manager. The application still uses the same server-side approval and simulated booking checks as an operational workspace.

## Workspace invitations and active roles

Managers share email-bound invitation links directly. MongoDB stores the token hash and expiry, and the acceptance transaction consumes the link when it adds the membership. Existing accounts keep their original workspace. Sessions record the active workspace, and the server reloads its current role on each request. This keeps permissions local to the workspace and allows role changes to take effect in existing sessions.
