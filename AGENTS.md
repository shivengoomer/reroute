# Reroute

Read PLAN.md, design.md, README and relevant code. Build one small complete shipment-recovery agent with Next App Router, strict TypeScript, Vercel AI SDK, Zod, real MCP over Streamable HTTP, and Langfuse. No login, MongoDB, Clerk, stdio, child processes, persistent business database or background workers in the deployed app.

The owner authorizes public GitHub pushes and Vercel deployment. Submission form and face-camera video are manual. Do not touch earlier projects or publish secrets. Use .env.example only; no credentials in source/history.

Follow design.md, shadcn/ui and restrained GSAP scroll animation. Use current installed API documentation. Keep code small, readable and explainable. Strict typing, schema-validated external inputs/outputs, deterministic money in integer cents, bounded tool/model calls, timeouts, abort propagation, and no hidden reasoning in UI.

Read tools via /api/mcp with a real HTTP MCP client. The model can recommend, hold or escalate; it cannot approve. book_reroute requires a signed exact-parameter approval token issued only after the user's approval. Token remains outside model context. Use idempotent mock-carrier confirmations; retries return the same confirmation for the same approved operation. Clearly label mock data/bookings. No real carrier integration.

Use Vercel WAF rate limiting for the public paid endpoint, not an in-memory serverless counter. Provider spend cap is an owner configuration step. Langfuse trace per run includes model/tool usage and latency with redaction and serverless flush. Preserve all six scenario evals; do not cut core traces, approval, Stop or escalation. Include injection fixture and direct booking-bypass tests.

Keep DECISIONS.md and factual AI_LOG.md. The owner must personally review and modify/explain the approval verifier before submission; never claim this happened automatically. Run lint, types, tests, build and npm run eval. Test real deployed scenario, approval and Stop. Do not claim submission readiness without live URL, repo, README and owner-recorded video.
