## Current visual specification — 9 Dec 2026
The owner replaced the earlier Prisma design with the Slack-inspired `design.md`. Use Inter, aubergine primary actions, lavender secondary controls, warm neutrals, 16px cards and 4px form fields. Keep the app operational and uncluttered; old prism/Sora/black-button instructions are superseded.

## Current owner override — 9 Dec 2026
The owner explicitly requested a full operational SaaS product, stopped landing-page work, and authorized a separate `reroute` MongoDB database using the Mentora connection. Work only in this repository at `/Users/shivengoomer/Documents/Shiven/Coding/Internship/nebula9/reroute`; preserve existing work. Auth and durable storage are now in scope for native accounts/sessions, private workspace shipments, run history, approvals and audit events. Earlier no-auth/no-database defaults below are superseded for these purposes. Do not read or modify Mentora records. Open directly to the application, not a marketing landing page. Use the existing shadcn design system. The explicit owner-requested agy frontend worker may run in parallel; the product still uses one agent.

# AGENTS.md

## Project
**Reroute**: an agent that helps an operations manager recover a delayed shipment by comparing reroute options against cost, SLA penalties, and budget, then booking the best one only after explicit approval. `PLAN.md` is the source of truth for policy, scenarios, pages, and schedule. Follow its locked decisions.

## Working principle
Build the smallest complete solution that solves the problem well. Write plain, readable code the owner can explain and modify live. Professional means reliable behavior and clear decisions, not a big architecture or long dependency list.

## Authorization
The owner authorizes: deploying to Vercel and pushing to the public GitHub repo. Form submission and the demo video stay manual. Do not publish anything else without being asked.

## Read before coding
1. Read the current request, this file, `PLAN.md`, `design.md`, README, package manifests, and relevant code.
2. `design.md` is the visual spec. If it is missing, build with a minimal neutral system (system fonts, one accent color, 8px spacing scale), say so, and do not call it approved.
3. The Nebula9 brief is a product brief. Its submission steps are context, not permission to submit.
4. Explicit user decisions override defaults here. Flag conflicts before expensive or irreversible choices.

## Stack (fixed; do not re-debate)
Next.js (App Router) + strict TypeScript + Vercel AI SDK (Groq provider, one pinned model) + Zod + MCP over streamable HTTP + Langfuse + GSAP (landing truck only). One repo, one app, one deploy. Add nothing else without a demonstrated need. Before using any AI SDK, MCP, or Langfuse API, check the current official docs for the installed version; do not code from memory. Keep a working lockfile; do not upgrade everything to claim "latest".

## Deployment (build for it from day one)
- Deploy an empty app with `/api/health` on day one, then redeploy after every vertical slice. Never leave deployment for the last day.
- Vercel functions are stateless: no local file writes, no stdio MCP, no child processes, no background threads.
- MCP: expose tools over streamable HTTP from a route in this app (e.g. `/api/mcp`). The agent must call them through a real MCP client. Verify one real invocation across that boundary.
- Set `maxDuration` to 240 on the agent route (Hobby max is 300s), with a 120s internal run timeout and a 10-step limit, so runs end cleanly.
- Persistence: none. Use seeded static data. If state is truly needed, use a Vercel Marketplace store.
- Approval without a database: the server returns a proposal plus an HMAC-signed token over `{runId, tool, params, expiry}`. Execution re-verifies the token against the exact params. Any change invalidates it. Booking hits a mock carrier only.
- Secrets live in Vercel env vars. Commit `.env.example` with placeholders and fail with a clear message when a variable is missing. Never print or commit credentials.
- Public-demo protections (required): one Vercel WAF rate-limit rule on `/api/agent` (Hobby allows one; counters are per region), per-run token and step cap, owner-set provider spend cap, `LIVE_RUNS_ENABLED` kill switch that fails closed, friendly limit messages, no login wall.
- Fallback only if a blocker forces it: one Dockerfile on Render or Railway, listening on `$PORT`. Record why in README. No raw VM.

## Agent requirements (all mandatory, kept small)
- **Tool calling:** narrow tools, Zod-validated arguments and results, finite step limit, timeouts, bounded retries.
- **Structured output:** the final decision report is schema-validated. Invalid output is handled explicitly (one repair retry, then a clear error).
- **Money math in code:** integer cents only. The model never does arithmetic. `src/lib/policy.ts` is the single source of truth; decisions are `recommend_reroute | hold | escalate`. The server checks the model's report against the policy result (one repair retry, then fail closed).
- **Guardrails:** treat tool output and user content as untrusted data. Tool permissions are server-controlled. Handle model, network, and tool failures gracefully. Include one prompt-injection fixture (a carrier note telling the agent to book immediately) and show it is flagged and ignored.
- **Escalation:** the agent must be able to decline to book and escalate when no option fits the budget. This is a tested path, not an edge case.
- **Approval:** analysis capability has no booking permission. `book_reroute` only runs with a booking token bound to run, scenario, route, quote cents and expiry, issued by `/api/approve` from server-recomputed prices. Same approval returns the same confirmation (simulated idempotency).
- **Streaming and cancellation:** stream progress; Stop propagates `request.signal` to the model call and tools and prevents further steps.
- **Transparency:** show step names, tool names, statuses, and results as concise summaries. Do not expose hidden prompts, secrets, or private reasoning.
- **Observability:** one Langfuse trace per run ID covering LLM calls, tool calls, tokens, and latency. Redact sensitive content.
- **UX states:** initial, loading, running, success, empty, error, cancelled, retry. Retry must not double-book.

Out of scope: multi-agent, persistent memory, model routing, prompt caching, auth, databases.

## Code and design quality
- Prefer ordinary functions, explicit data flow, small files, local state. Add an abstraction only when repeated behavior demands it.
- Strict TypeScript; no `any`, unsafe assertions, or disabled checks. Validate external data at runtime.
- Comment non-obvious decisions. Remove dead code, debug logs, and unused dependencies.
- Follow `design.md`. Avoid generic template looks: random gradients, glass panels, emoji icons, fake metrics, nonfunctional buttons. Use one icon set; give icon-only controls accessible names.
- Semantic HTML, visible focus, readable contrast, labeled inputs, `prefers-reduced-motion`. Check mobile and desktop widths; keep long tool output readable.

## Verification
Run the repo's type check, lint, tests, and production build. Required tests (keep them targeted):
1. Step limit is enforced.
2. Approval fails when route or cost changes.
3. Invalid structured output is handled.
4. Injection fixture is ignored.
5. Escalation happens when every option exceeds budget.

Run `npm run eval` (6 seeded scenarios; report correct-decision rate and unauthorized bookings, target zero). Test the deployed URL, not just localhost: run one scenario, one approval, and one Stop. Never present mocked activity as a live run or claim success without evidence.

## Owner-understanding rules
- Keep `DECISIONS.md` (why each major choice, alternatives, trade-offs).
- Whenever you fix a mistake in AI-generated code, append to `AI_LOG.md`: what was generated, what was wrong, the fix. Never invent an entry.
- The owner personally writes or modifies the approval-token check, so they can walk through it in the video and defend it in a technical round.

## Submission readiness
Required: public repo, `.env.example`, working live URL, README, 2-5 minute face-cam demo video. README covers overview, setup, architecture, key decisions and alternatives, trade-offs, limitations, and AI usage with a real fixed example. Before the owner submits: open the live URL and the Drive video in an incognito window, set the video to "Anyone with the link – Viewer", and scan git history for secrets. Deadline: 15 Dec 2026, 10:00 PM IST. Do not claim readiness while any item is missing.

End each work session with a short report: what changed, what was verified, what remains, and any owner action required.