# Reroute

Reroute helps freight operations teams decide what to do when a shipment will miss its delivery deadline. Start with a carrier update and alternate quotes. The agent gathers evidence, the server compares costs and deadlines, and a manager reviews the exact quote before a simulated booking.

[Open the live app](https://reroute-jet.vercel.app/) · [Try a shipment recovery](#try-a-shipment-recovery) · [Run locally](#run-locally) · [Architecture](#architecture)

## Try a shipment recovery

1. Open the live app, create a workspace, then choose **Try a walkthrough as analyst** from **Overview**. The walkthrough uses an isolated practice workspace.
2. Open the Rotterdam-to-Munich case. Verify the destination, deadline, budget, and quotes. Choose **Compare costs** for the calculator or **Review with AI** for the evidence and explanation. The seeded case compares a **$6,000 late penalty** for waiting with a **$3,800 air quote** that arrives on time.
3. Open **How this was decided** to inspect the numbers and evidence. Send the proposal to the manager and open **Approvals**.
4. Choose **Continue as demo manager**, review the exact quote, and select **Approve and simulate booking**. Verify the receipt and check **History** for who did what.

For a separate intake demo, open **Start a recovery case** and choose the **Missed rail connection** example.

## Architecture

![Reroute workflow showing verified facts, AI and MCP evidence, server cost policy, manager approval, simulated booking, and audit history](docs/reroute-flow.svg)

[Editable draw.io diagram](docs/reroute-flow.drawio)

| Layer | Responsibility |
| --- | --- |
| **Workspace UI** | Next.js App Router and TypeScript render intake, charts, tool progress, review, approval, and case history. The analyst can stop a running investigation. |
| **Intake and verification** | Parse supported documents locally first. Optional AI extraction helps fill gaps. The operator verifies facts against the source and saves a case revision before analysis. |
| **Agent and tools** | Vercel AI SDK orchestrates a bounded investigation using Groq or configured Gemini. An MCP client calls the same app’s Streamable HTTP endpoint at `/api/mcp`. Tools gather shipment, carrier, contract, quote, and optional corridor evidence. Zod validates inputs and the structured report. Untrusted carrier instructions are screened, and an open clarification pauses the case for human input. |
| **Cost and approval** | The server computes USD amounts in integer cents and chooses reroute, hold, or escalate. If model review fails or disagrees with the policy, the UI labels the calculator result. An HMAC approval binds the authorized workspace, session, run, shipment revision, route, price, and expiry. |
| **Persistence and observability** | MongoDB stores cases, runs, approval decisions, simulated receipts, and history. Booking and its audit updates share a transaction. Langfuse records model and tool observations, latency, and token usage when configured. |

Staff and analysts can verify facts, run investigations, and submit eligible reroutes. Managers can approve or reject, simulate a booking, invite workspace members, and change shared defaults. Viewers have read-only access. See [the workspace role decisions](DECISIONS.md) for more detail.

## Run locally

**Prerequisites** · Node.js 24, npm, and a MongoDB Atlas cluster or local replica set. Booking uses MongoDB transactions.

```bash
git clone https://github.com/shivengoomer/reroute.git
cd reroute
npm ci
cp .env.example .env.local
openssl rand -hex 32
```

Copy the generated value into `APPROVAL_SECRET` in `.env.local`, then configure the environment below. Keep the environment file private.

| Variable | Local value or purpose |
| --- | --- |
| `APP_URL` | `http://localhost:3210`. Use this same origin in your browser. |
| `MONGODB_URI`, `MONGODB_DB` | Use a connection string with write access to the dedicated `reroute` database. Set `MONGODB_DB=reroute`. |
| `APPROVAL_SECRET` | Use the generated value. At least 32 characters. |
| `REROUTE_DEMO_ENABLED` | Set to `true` for the isolated analyst and manager walkthrough. |
| `LIVE_RUNS_ENABLED`, `GROQ_API_KEY`, `GROQ_MODEL` | Enable live review with `LIVE_RUNS_ENABLED=true` and a valid provider key. Keep the sample Groq model or specify one your account supports. Leave live runs disabled to use local intake and cost comparison without a model key. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional. Enables shared Redis caching for public corridor weather and road geometry. Use a Redis region close to the application runtime. MongoDB remains the fallback cache. |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASEURL` | Set these to enable tracing for your Langfuse project. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Register `http://localhost:3210/api/auth/callback/google` on a Google OAuth web client. Email and password sign-in work independently. |

```bash
npm run dev -- --port 3210
```

Open [localhost:3210](http://localhost:3210), create a workspace, and follow the [walkthrough](#try-a-shipment-recovery). The full AI proposal and manager approval path uses live review. The calculator works without a model key.

The remaining integrations, including Gemini and password recovery, are documented in [the environment template](.env.example). To deploy on Vercel, set `APP_URL` to the exact deployed origin and allow the deployment to connect to MongoDB. For Google OAuth, register that origin’s `/api/auth/callback/google` separately. Before enabling public live runs, configure the `reroute-analysis` Vercel Firewall rule and a provider spending limit.

## Technical decisions and trade-offs

| Decision | Alternative considered | Trade-off |
| --- | --- | --- |
| **One bounded agent** | Multiple agents for intake, analysis, and reporting | A single review is easier to trace and gives one authoritative proposal. The step and time budgets constrain deeper investigations. |
| **Streamable HTTP MCP** | Call the tools directly as TypeScript functions or run a stdio server | HTTP adds a round trip and capability checks. It keeps the tool boundary explicit and runs within Vercel’s serverless model. |
| **Integer-cent policy with manager approval** | Let the model rank quotes or book directly | Server-owned arithmetic makes quotes reproducible and auditable. The fixed policy and approval step limit flexibility and add an explicit handoff. |
| **Local parser first** | Send every source to a model | Common sources can be processed cheaply. Scanned pages and ambiguous documents need manual input or further review. |
| **MongoDB transactions for booking** | Keep the demo stateless or store each change independently | The receipt and history stay consistent under retries. The workflow needs a replica set and a working database connection. |

[Decision log](DECISIONS.md)

## Known limitations

- Carrier quotes and bookings are simulated. The workflow does not dispatch freight or confirm real-world delivery.
- The policy uses USD integer cents and whole-day estimates. It covers the verified quotes and supported SLA rules, including daily fees, grace periods, and caps. It cannot model every carrier contract.
- Intake accepts text-bearing PDFs, TXT, CSV, and JSON. Scanned PDFs require external OCR or manual entry. Extracted facts still need verification.
- Weather and road checks are advisory. Public upstream services can fall back to labeled fixtures. The public OSRM instance is for demonstration use.
- Live analysis depends on provider credentials, quotas, and network availability. The deterministic comparison is available separately and cannot authorize a booking.

## How AI helped during development

I used AI to draft parts of the application, including the MCP tool handler and telemetry wiring. I reviewed the generated code against the installed dependency types and corrected the code where those APIs differed.

**Example · MCP tool cancellation.** The generated handler tried `extra.signal`, then `extra.abortSignal`. The installed MCP SDK’s types exposed the signal at `extra.mcpReq.signal`. I corrected the handler and combined it with the HTTP request signal so either cancellation can reach the tool.

```ts
const signal = AbortSignal.any([request.signal, extra.mcpReq.signal]);
const result = await executeTool(name, input, capability, signal);
```

The fix is in [the MCP route](src/app/api/mcp/route.ts). [AI corrections log](AI_LOG.md)

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

With the local app running on port 3210, run the deterministic evaluation across the real HTTP MCP boundary.

```bash
EVAL_URL=http://localhost:3210 npm run eval -- --offline
```

The evaluation covers rerouting, holding, escalation, prompt injection, tool retry, priority tie-breaking, and SLA grace periods and caps. It checks expected policy decisions and unauthorized bookings. It does not measure live model accuracy. See the [recorded evaluation results](src/evals/results.json) and [workflow verification notes](WORKFLOW_VERIFICATION.md).
