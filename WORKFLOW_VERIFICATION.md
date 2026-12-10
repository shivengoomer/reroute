# Workflow verification — 10 December 2026

Scope requested: Groq and Langfuse; Google and email delivery deferred. No reverse proxy.

## Results

| Check | Actual result |
|---|---|
| Production build and strict TypeScript | Passed |
| ESLint | Passed with zero errors; 280 warnings, mostly third-party skill assets, plus the TanStack React Compiler compatibility warning |
| Restarted production server | Health 200; private weather/road endpoints 401 for guests; cases redirects to login |
| Targeted regression suite | 58 tests passed |
| Authenticated HTTP/Mongo workflow | Passed: native accounts, protected return paths, isolation, local PDF parsing, verified facts, MCP clarification, approval tampering/roles/versions, concurrent mock booking, closure and history |
| Real MCP boundary | Passed; requests cross Streamable HTTP client/server |
| Langfuse delivery | Passed: parent trace and two actual MCP observations were delivered and read back through Observations API v2; this check invoked no LLM |
| Actual saved-case Groq request | Blocked: provider returned HTTP 401, `invalid_api_key` / `Invalid API Key` |
| Failed AI run safety | Passed: failure persisted, zero successful model/tool steps, zero reported model tokens, zero bookings; no synthetic report substituted |
| OSRM road provider | Live route result returned in the direct provider check |
| Open-Meteo | Timestamped cached provider result returned; correctly labeled cached, not live |
| Live model-selected tools, successful report, model token tracing and live-model Stop | Cannot be confirmed until Groq accepts the configured key |

Both `.env.local` and `.env` were checked. They contain the same Groq value; neither is accepted by Groq. No key was displayed or committed. The key has the expected prefix and no surrounding whitespace; an active replacement is required.

## Real-data corrections

- Weather is matched to the selected shipment's supported corridor. Unsupported shipment lanes explicitly return unavailable; they no longer inherit Rotterdam–Munich weather.
- Application road/weather endpoints reject unknown corridor IDs and require a private session.
- Provider failures return unavailable, with no sample weather, travel time or geometry substituted. Internal fixtures remain available only to developer evaluations/tests.
- Removed preset map savings, disruption costs and carrier recommendations. These figures must come from a saved case, not corridor presets.
- Removed the fabricated delayed-baseline route line and straight-line fallback presented as an OSRM road route.
- Driving times are labeled as OSRM car-profile estimates, not carrier truck arrival promises.

## What “real” means here

Private case facts, budgets, SLA terms and carrier quotes come from the user's saved inputs/documents and are loaded through authenticated MongoDB/MCP operations. The verification harness uses isolated QA records explicitly labeled as verification inputs; it does not claim these are real commercial shipments. Those records are cleaned up after each run.

Road geometry and weather come from the named providers or timestamped provider caches. Carrier pricing/status is not connected to a live carrier service. Booking remains simulated and notices remain drafts. No actual freight transport, payment or customer message was performed.

`scripts/verify-live-workflow.ts` exercises an actual saved private case through the Groq endpoint and, if generation succeeds, checks exact approval, persisted simulated booking and verified closure. On a rejected provider credential it exits blocked and records the failure without inventing a successful decision. Its latest bounded result is saved under ignored `work/live-workflow-check.json`.
