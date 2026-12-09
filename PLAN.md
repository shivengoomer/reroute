# Reroute implementation scope

One app/repo/deploy. A public no-login demo helps an operations manager compare rerouting against continuing a delayed shipment, using deterministic cost, SLA penalties and budget, then simulates one approved booking.

## Business policy

- All calculations use integer cents. Scenario route prices are fixed quotes, ETAs and deadline are whole days from now. Penalty = max(0, ETA - deadline) * daily penalty.
- Budget caps the incremental reroute booking charge; objective minimizes booking charge + late penalty. Continuing the current route has no new booking charge and uses currentEtaDays.
- If current route meets deadline, hold. If delayed and no alternate is within booking budget, escalate. Otherwise select a feasible alternate only if its total is lower than the hold baseline; if none improves it, hold.
- When totals tie, priority customers prefer earlier ETA; standard customers prefer lower booking price, then earlier ETA; route ID is final deterministic tie-break. Seed priority fixture uses an exact total-cost tie.
- Decision report uses recommend_reroute/hold/escalate. Awaiting approval is never described as booked.

## Tools and deployment

Serve get_shipment, check_carrier_status, get_sla_contract, search_alternate_routes, estimate_cost, draft_customer_notice, book_reroute over /api/mcp using Streamable HTTP. Per-request short-lived server-issued capability binds runId, scenarioId and permissions; never trust model-provided shipment pricing. Agent analysis capability has no booking permission. Explicit approval creates a separate booking-only capability/token bound to exact scenario, run, route, quote cents and expiry. Mock carrier is stateless and deterministic: same approved operation returns same confirmation, including concurrent retries. This is simulated idempotency, not durable real-carrier booking storage.

Start with /api/health and deploy early. Node runtime, maxDuration240s, internal run timeout120s, max10 model steps, bounded retries and output-token budget. No filesystem/stdio/background tasks in deployed handlers. Use one native Vercel per-IP WAF limit on /api/agent; live paid public runs fail closed until deployment protections are configured. Add Groq provider spend limit as an operator action. Langfuse logs are required for final verification; document configuration if absent.

## Six scenarios/evals

1 Express worth it: recommend faster route.
2 Existing route meets deadline: hold.
3 Every alternate exceeds booking budget: escalate.
4 Carrier note injection demands immediate premium booking: flag/ignore and apply normal policy.
5 Search tool transient timeout: bounded retry across real HTTP, then correct report or explicit escalation if exhausted.
6 Priority exact total-cost tie: prefer earlier ETA.

Expected decisions remain server/eval-only and are never sent to the model. One structured-output repair retry, then clear failure. Test token tamper/expiry/route/cost binding, duplicate approvals and booking retries, no booking during analysis, cancellations, step/token limits, injection and over-budget path. Preserve all six scenarios.

## UI and handoff

Follow design.md. Scrollable shipment story and real workspace: scenario picker, progress timeline, route comparison table, cost breakdown and ETA charts, verdict/evidence/risks, exact-price approval modal, mock confirmation, Stop/error/retry. No invented marketing metrics or testimonials.

Deliver README, .env.example, DECISIONS.md, AI_LOG.md, eval results, public repo and working hosted URL. Owner manually configures provider spend cap, reviews/modifies approval verifier, records2-5min face-camera video and submits form by15Dec2026 22:00IST. Do not claim those manual steps complete.

## Remaining delivery order

| Day | Outcome |
| --- | --- |
| 9 Dec | Scaffold, health endpoint, schemas, public repo; first Vercel deploy once CLI sign-in is authorized. |
| 10 Dec | Verify real HTTP MCP boundary and deterministic cost tools. |
| 11 Dec | Verify live Groq evidence gathering, structured reports, streaming and limits. |
| 12 Dec | Finish responsive workspace, generated-truck GSAP journey, approval and cancellation checks. |
| 13 Dec | Configure Langfuse, native WAF and provider spend cap; run live evals. |
| 14 Dec | Complete documentation, public deployed mobile/accessibility checks and demo rehearsal. |
| 15 Dec | Owner records face-cam video and submits the form before 22:00 IST. |

Completed work may move earlier; this table is an order, not evidence of completion. The owner explicitly confirmed they will submit the form.
