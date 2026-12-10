# Reroute — 60-Second Demo Script

## 0:00–0:15 · Connect an MCP Client to `/api/mcp`
1. Start the server (`npm run dev`) and verify health:
   ```bash
   curl -s http://localhost:3000/api/health
   ```
2. Point any Streamable HTTP MCP client (`@modelcontextprotocol/client` or Inspector) at `http://localhost:3000/api/mcp` with a scoped `mcp` capability token (`scope: "analysis"`).
3. List the read-only tools exposed: `get_shipment`, `check_carrier_status`, `get_sla_contract`, `get_route_weather`, `search_alternate_routes`, `estimate_cost`, `draft_customer_notice`, and `request_clarification`.

## 0:15–0:40 · Investigate a Delayed Case
1. Open `/console?scenario=express` (or create a case via `/intake` with pasted SLA contract text).
2. Run the investigation:
   - Watch the LLM call `get_shipment`, `check_carrier_status`, `get_sla_contract`, `get_route_weather`, `search_alternate_routes`, and `estimate_cost`.
   - Note that `policy.ts` computes exact integer cents (`$3,800` Air Express vs `$6,000` hold exposure) while Open-Meteo corridor weather appears as advisory **Route signals**.
   - On injection scenarios (`scenario=injection`), observe the untrusted carrier note flagged as `[QUARANTINED]` without affecting the cost winner.

## 0:40–1:00 · Hit the Human Approval Gate
1. Inspect the **Approval** card showing the exact quote (`$3,800`), route (`AIR`), and run ID.
2. Attempting to call `book_reroute` with an analysis-scoped token fails closed.
3. Click **Approve exact quote** to mint the HMAC-bound approval token (`src/lib/security.ts`) and execute the idempotent simulated booking (`simulated: true`).
