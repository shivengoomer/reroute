# AI corrections

## 2026-12-09 MCP cancellation context

Generated: a tool handler combined the request signal with `extra.signal`, then an attempted `extra.abortSignal` compatibility fix.
Problem: installed MCP SDK 2.5 places the cancellation signal at `extra.mcpReq.signal`; strict TypeScript rejected both older shapes.
Fix: inspected installed ServerContext/BaseContext declarations and used `extra.mcpReq.signal`, retaining request signal propagation.

## 2026-12-09 AI SDK telemetry

Generated: telemetry settings included `metadata` on AI SDK 7 `TelemetryOptions`.
Problem: installed types reject that property. The current Langfuse AI SDK 7 integration differs from the older telemetry configuration.
Fix: registered the installed Langfuse integration, disabled input/output recording, and stored run metadata on the parent observation.

## 2026-12-09 Dependency footprint

Generated: broad OpenTelemetry NodeSDK dependency selection.
Problem: the selected transitive dependency graph contained production audit findings and unnecessary instrumentations.
Fix: replaced it with the current NodeTracerProvider and required exporter dependency. Production `npm audit --omit=dev` reported zero vulnerabilities after the change.

## 2026-12-09 Offline evaluation entry point

Generated: eval script used top-level await in a package without ESM mode.
Problem: tsx selected CommonJS output and refused to transform it.
Fix: moved the script into an async main function with explicit failure reporting. All six offline HTTP MCP cases then passed.

## 2026-12-09 Product copy and readiness

Generated: landing-page text exposed internal token, HTTP and integer-cent implementation details in primary product copy; frontend readiness required the public-demo flag even locally.
Problem: nontechnical operations users need understandable decisions and local testing should not depend on the hosted firewall flag.
Fix: rewrote the story around delay, costs and approval; used the server's configured state and added an explicitly labeled deterministic preview with no booking authority.

## 2026-12-09 Truck scroll visibility
Generated: full-page truck progress started at page scroll zero and interpolated from the hero dock to the closing dock.
Problem: browser measurements showed the truck near y=843 at scroll400 in a900px viewport, so much of the early journey was clipped below the fold.
Fix: start scrubbing when the hero dock reaches58% of the viewport and map the destination to the same viewport lane. This preserves the hero resting pose and keeps the moving truck visible.

## 2026-12-09 Responsive scene transforms
Generated: new pinned scene initialized xPercent without clearing the previous responsive X translation and scale.
Problem: changing breakpoint and returning to the opening chapter left half the truck offscreen on mobile.
Fix: explicitly reset x/y/scale/rotation before constructing each responsive timeline. Also softened the truck shadow and placed chapter navigation targets after their visual transitions.

## 2026-12-09 Operator auth & CSS scroll-driven truck track
Generated: initial auth routes, `/login` and `/auth` pages, and a pinned/MotionPath truck animation, followed by a simplified fixed left-edge CSS scroll-driven inline SVG truck (`ScrollTruckTrack`).
Problem: parallel file writes left `ScrollTruckTrack.tsx` and `scroll-truck-track.css` empty on the first pass and missed the `page.tsx` import.
Fix: rewrote `ScrollTruckTrack.tsx` and `scroll-truck-track.css`, wired `<ScrollTruckTrack />` in `src/app/page.tsx`, added `tests/auth.test.ts`, and verified `typecheck`, `lint`, `test`, and `next build`.

## 2026-12-09 Durable SaaS and concurrency
Generated: temporary sign-up stored users in a process-local Map and accepted a client-selected role; the app contained two different sets of scenario values.
Problem: accounts disappeared on restart, role selection was untrusted, and eval expectations could diverge from runtime decisions.
Fix: added isolated MongoDB workspaces, opaque revocable sessions, server-assigned ownership, role checks and canonical scenarios/policy with expected outcomes only in eval code.

Generated: booking transactions initially retried transient conflicts immediately with only one retry.
Problem: the real three-concurrent-request integration test returned a MongoDB write conflict before the first transaction committed.
Fix: detect write-conflict code112 as well as driver error labels, and allow two bounded retries with short jittered delay. Retest must confirm one persisted booking and one audit event.

## 2026-12-09 Concurrent booking transaction
Generated: a MongoDB transaction wrapper for booking, shipment and audit updates.
Problem: a real three-request concurrency verification exposed MongoDB write-conflict code 112; one request could fail instead of returning the existing confirmation.
Fix: bounded three-attempt transactions recognize transient conflicts, retry with short jitter, and return the existing booking idempotently. Repeated HTTP/MCP verification produced one booking and one audit event.

## 2026-12-09 Dashboard evidence and form boundaries
Generated: a sparse operational dashboard and an evaluation results file with outdated route IDs.
Problem: equal visual weight obscured the next recovery action; the recorded eval file did not match the current canonical scenario IDs. CSV quoting alone also allowed spreadsheet formulas, and post-login redirects needed backslash/control-character checks.
Fix: composed a clearer dashboard from shadcn cards/tabs/table/chart with actual shipment exposure and a visible review/compare/approve workflow; regenerated evaluation evidence from six real MCP runs; added formula neutralization, local redirect validation and targeted boundary tests.

## 2026-12-09 Public preview origin
Generated: same-origin action verification compared Origin only with the internal request URL.
Problem: the public tunnel terminates HTTPS and forwards to localhost, so a legitimate Preview comparison failed the origin check.
Fix: allow the exact configured APP_URL origin in addition to the request origin; do not trust arbitrary forwarded hosts. Added a test rejecting a spoofed forwarded host, and verified preview results through the public browser URL.

## 2026-12-09 Responsive visual hierarchy
Generated: the earlier dashboard gave many bordered sections similar weight, and phone shipment tables required horizontal scrolling to reach actions.
Problem: the owner found the visual hierarchy and component presentation inadequate and supplied a replacement design.
Fix: rebuilt the dashboard composition and shared palette/type/control system, simplified the agent and account screens, and added mobile shipment cards. Browser checks confirmed phone search retained the correct case and exposed both View case and Compare routes.


## 2026-12-10 Antigravity case UI review
Generated: a new shell, Overview, case queue, case workspace and History components.
Problem: the generated Overview said to confirm final delivery although the carrier is mocked; the case header lacked a semantic h1/Edit facts action, and generated auth/workspace event names did not match the application events.
Fix: changed closure copy to verifying a decision/mock receipt, added h1/edit and phone metric hierarchy, and matched reroute-prefixed events. Browser verification completed a missing-budget case through escalation, human closure and History, with no phone overflow.

## 2026-12-10 Checkpoint refresh and contextual navigation
Generated: a direct state-setting refresh effect and a scripted wrapper edit for embedded views.
Problem: React lint rejected the refresh effect; one wrapper script stopped at a missing marker. Restored investigations could also lose their case context, and an automatic query intent could repeat on refresh.
Fix: refresh through abortable async fetch callbacks, complete the missing wrapper, verify matching shipment IDs, preserve the latest saved run and consume the auto intent once. Lint/types/build and local case checks passed. Hold/escalation approval is explicitly labeled not needed rather than displayed as completed.


## 2026-12-10 Data provenance and corridor verification
Generated: corridor map presets with simulated savings/recommendations, default Rotterdam–Munich weather, and fixture fallbacks for failed road/weather requests.
Problem: these could be mistaken for evidence about the user's saved shipment. An invented baseline line and a fixed truck multiplier also appeared as route information.
Fix: bind weather to supported shipment endpoints; explicitly report unavailable for unsupported/failed provider data; require sessions and validated corridor IDs; remove preset commercial figures and the false baseline line; show provider driving estimates with their actual profile. Added a targeted no-substitution/corridor regression test and checked actual OSRM/Open-Meteo sources.

## 10 December 2026 — Approval queue refresh
Generated: the approval view fetched current runs but selected the workspace snapshot first.
Problem: a previously loaded empty workspace list could hide newly fetched pending proposals.
Fix: prefer the page's current run response and refresh it on workspace-change events. Preserve the live/awaiting-approval filter; failed and preview runs cannot be approved.

## 10 December 2026 — Hero video hydration
Generated: the hero zoom animation style depended on the device reduced-motion hook during render.
Problem: the server rendered no animation while the client rendered the zoom, causing a hydration warning.
Fix: keep the class and initial inline style identical across server and client; define zoom and reduced-motion overrides in CSS. Playback preference remains enforced in the effect.

## 10 December 2026 — Footer icon export
Generated: Antigravity's footer used a Github icon export from lucide-react.
Problem: the installed Lucide version does not export that brand icon, so the page failed compilation.
Fix: use the existing ArrowUpRight icon for the external repository link and validate against the installed package.


## 2026-12-11 Focus after opening a workflow step

Generated: effects used state flags to move keyboard focus to the investigation and intake headings.
Problem: clearing the state flags synchronously inside effects violated the React hooks lint rule and triggered another render.
Fix: use refs for the one-time focus requests and consume them after the target heading renders.

## 2026-12-11 Mobile drawer icon props

Generated: the mobile drawer passed an ARIA string to icons typed by the navigation model.
Problem: the navigation icon type expects a boolean, which failed the production type check.
Fix: pass a boolean to the icon components.

## Reopening a case after a streamed run

MongoDB stored an undefined event proposal as null. The workflow response schema rejected the saved timeline and blocked the case checkpoint. New writes omit the field, and reads normalize existing null values.

## Case proposal submission

Typecheck found that the new submission endpoint called the existing policy comparator without importing it. Added the import and reran the phase checks.

## 12 Dec · Carrier email extraction
Generated: Groq extraction initially passed model strings into the intake form when an evidence excerpt matched.
Problem: Browser testing exposed day labels in numeric fields, a budget copied into the late-fee cap, and missing quote evidence.
Fix: Clarified the extraction prompt, normalized supported day and money formats, verified date and money formats server-side, and required source evidence for quotes and flat fees.

## 12 Dec · Approval handoff
Generated: The initial approval flow tied visibility in Approvals to the expiry of a short-lived quote token and allowed a new investigation to supersede a submitted proposal.
Problem: A current proposal could disappear while a manager was waiting to review it.
Fix: Store the submitted proposal independently of short-lived tokens, query a dedicated queue, issue fresh tokens to managers, and block new runs while the saved proposal is under review.

## 12 December 2026 · Active workspace sessions
Generated: Added workspace memberships and stored the selected workspace in the session.
Problem: Session lookup still returned the account’s original workspace, which dropped the invited role after sign-in.
Fix: Resolve the session’s workspace ID against the account’s current membership on every authenticated request.
