# Assignment coverage and verification

Reviewed 10 December 2026 against all eight pages of `Assignment-Nebula9.pdf` using local macOS OCR because the PDF has no selectable text. Pages 5–8 contain the task, mandatory technical expectations, optional features and deliverables. Document submission instructions are context; the owner handles submission.

## Mandatory engineering expectations (page 6)

| Requirement | Implementation | Evidence / remaining work |
|---|---|---|
| Meaningful agentic use case (page 5) | Multi-step shipment recovery with facts, evidence, comparison, approval and outcome verification | Local complete case journey verified. Mock carriers and user-supplied quotes are explicit. |
| LLM chooses tools; validated input/output and step limit | Vercel AI SDK `generateText` tools in `src/lib/agent.ts`; Zod in `tool-service.ts`; step/token/time budgets | Policy/safety tests pass. Actual LLM execution still blocked by Groq HTTP 401; model-driven tool choice must be verified live. |
| MCP | Real Streamable HTTP client in `mcp-client.ts` calls `/api/mcp`; eight tools, separate analysis/booking capability | Six real-HTTP-MCP evaluations plus real booking and clarification integration pass. This is not merely an MCP-shaped local function. |
| Orchestration | Vercel AI SDK bounded investigation + schema-validated report/repair phases | Code and strict build verified; live model execution pending. One product agent is sufficient. |
| Structured output | Zod report schema and server comparison with deterministic policy; one repair, then explicit error | Invalid-report repair and policy tests pass. Live provider schema output pending. |
| Observability | Langfuse parent run, model/tool observations, tokens and latency; source input/output redacted | Langfuse auth HTTP 200. Tool-only parent + two real MCP observations delivered and read back. Successful model token/latency trace still requires a live run. |
| Guardrails | Untrusted note quarantine, schema/policy validation, authorization, limits, bounded retry and safe failures | Injection, escalation, token binding, cancellation, isolation and concurrency tests pass. Heuristic injection detection is a basic guard, not a universal detector. |
| React/Next.js + TypeScript | Next.js App Router and strict TS | Production build/type check pass. |
| Streaming + Stop | NDJSON progress and cancellation propagated through model/MCP/tool calls | Abort test and UI controls verified; real-model Stop demonstration pending valid credentials. |
| Agent transparency | Actual tool steps/status/results/timings; persisted run summaries; evidence and mode labels | Real MCP summaries and local preview distinction verified. No fabricated live reasoning/activity. |
| Human in the loop | Fact verification, exact signed quote approval, final outcome checklist/note; roles and revisions enforced server-side | Real HTTP/Mongo tests cover tampering, stale data, role denial, duplicate confirmation and verified closure. |
| Workspace collaboration | Manager invitations and scoped Staff and Analyst roles | Verified two separate native accounts from live agent review and submission through manager approval and simulated booking in one workspace. |
| Loading/error/retry UX | Shared SaaS shell, four main destinations, contextual case tabs, empty/error/cancelled/stale states, mobile menu/cards | Desktop/390px browser journey verified. Public deployment/browser validation remains pending. |

## Optional features (page 7)

- Useful generated UI: structured report cards, route/cost table, charts, editable extracted facts and approval forms.
- Basic evaluations: 40 targeted tests and six deterministic policy/MCP scenarios; live-model evaluations remain separate.
- Model routing: task-specific configured Groq/Gemini routes and one bounded provider failure fallback; local parsing first. Routing logic tested; cross-provider live fallback pending credentials.
- Durable cases/history provide continuity. Do not describe storage alone as agentic memory.
- Multi-agent product orchestration, agentic RAG and prompt caching are intentionally excluded because this focused workflow does not require them. Antigravity is a development worker, not a second product agent.

## Mandatory deliverables (pages 7–8)

| Deliverable | Status |
|---|---|
| Public repository, complete source, `.env.example`, no credentials | Repository exists; changes documented; perform secret scan before each push. |
| Public working deployment | Pending Vercel authorization/configuration and deployed core-flow verification. Localhost does not satisfy this requirement. No reverse proxy. |
| README with setup, architecture, decisions, alternatives, trade-offs, limitations and a real AI correction | Present; details in README, DECISIONS.md and AI_LOG.md. |
| 2–5 minute demo with face cam throughout | Owner action; not recorded/submitted by the agent. |
| Accessible live/video links and Drive Viewer sharing | Owner/deployment verification still required. |

Deadline in the PDF: 15 December 2026, 10:00 PM IST. A live deployment and face-cam video are mandatory. The app is not submission-ready while those or live LLM verification are missing.
