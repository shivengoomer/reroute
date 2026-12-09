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
