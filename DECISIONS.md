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
