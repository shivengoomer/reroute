import { modelRoutes } from "./model-router";
import { storageConfigured, database } from "./database";
import type { SystemCheck } from "./saas-contracts";
export async function systemChecks(connect = false): Promise<SystemCheck[]> {
  const routes = modelRoutes("analysis");
  const checkedAt = new Date().toISOString();
  const secret =
    process.env.APPROVAL_SECRET ?? process.env.REROUTE_SIGNING_SECRET;
  const live =
    (process.env.LIVE_RUNS_ENABLED ?? process.env.PUBLIC_DEMO_ENABLED) ===
    "true";
  const result: SystemCheck[] = [
    {
      id: "database",
      name: "Workspace database",
      status: storageConfigured() ? "warning" : "not_configured",
      detail: storageConfigured()
        ? "Connection configured; run checks to verify connectivity."
        : "Add MONGODB_URI. Only the reroute database is used.",
      checkedAt,
    },
    {
      id: "model",
      name: "AI provider/model router",
      status: routes.length ? "warning" : "not_configured",
      detail: routes.length
        ? `Configured routes: ${routes.map((r) => `${r.provider}/${r.model}`).join(" → ")}. Run checks to verify provider access.`
        : "Add a Groq key or a Gemini key plus model. Free local intake parsing remains available.",
      checkedAt,
    },
    {
      id: "approval",
      name: "Approval signing",
      status: secret && secret.length >= 32 ? "pass" : "fail",
      detail:
        secret && secret.length >= 32
          ? "Server signing secret is configured; quote, workspace and version are bound to approvals."
          : "Configure a signing secret with at least 32 characters.",
      checkedAt,
    },
    {
      id: "tracing",
      name: "Langfuse observability",
      status:
        process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY
          ? "warning"
          : "not_configured",
      detail:
        process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY
          ? "Keys present. Trace delivery must be verified in a live run."
          : "Configure Langfuse keys to trace live model and tool calls.",
      checkedAt,
    },
    {
      id: "live",
      name: "Live-run control",
      status: live ? "pass" : "warning",
      detail: live
        ? "Live runs enabled; step, token and timeout limits remain active."
        : "Live runs paused. Deterministic sample comparisons remain available.",
      checkedAt,
    },
    {
      id: "firewall",
      name: "Public rate protection",
      status: process.env.VERCEL ? "warning" : "warning",
      detail: process.env.VERCEL
        ? "Native Vercel rate-limit rule must be configured; paid runs fail closed when unavailable."
        : "Local mode. Vercel WAF and provider spend cap must be verified before public paid use.",
      checkedAt,
    },
    {
      id: "osrm",
      name: "OSRM routing API",
      status: "warning",
      detail: "Public demo server (router.project-osrm.org); run checks to probe reachability.",
      checkedAt,
    },
    {
      id: "weather",
      name: "Open-Meteo weather API",
      status: "warning",
      detail: "Corridor forecast API (api.open-meteo.com); run checks to probe reachability.",
      checkedAt,
    },
  ];
  if (connect) {
    if (storageConfigured())
      try {
        const dbStart = performance.now();
        await (await database()).db.command({ ping: 1 });
        const dbMs = Math.round(performance.now() - dbStart);
        result[0] = {
          ...result[0],
          status: "pass",
          detail: `Connected successfully to the isolated reroute database (${dbMs}ms).`,
        };
      } catch {
        result[0] = {
          ...result[0],
          status: "fail",
          detail:
            "Database connection failed. Check URI, user permissions and network allowlist.",
        };
      }
    if (routes.length) {
      const providers = [...new Set(routes.map((r) => r.provider))];
      const states = await Promise.all(
        providers.map(async (provider) => {
          try {
            const response = await fetch(
              provider === "groq"
                ? "https://api.groq.com/openai/v1/models"
                : "https://generativelanguage.googleapis.com/v1beta/models",
              {
                headers:
                  provider === "groq"
                    ? { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }
                    : {
                        "x-goog-api-key":
                          process.env.GEMINI_API_KEY ||
                          process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
                          "",
                      },
                signal: AbortSignal.timeout(7000),
                cache: "no-store",
              },
            );
            return { provider, ok: response.ok };
          } catch {
            return { provider, ok: false };
          }
        }),
      );
      result[1] = {
        ...result[1],
        status: states.some((s) => s.ok) ? "pass" : "fail",
        detail:
          states
            .map(
              (s) =>
                `${s.provider}: ${s.ok ? "credentials accepted" : "unavailable or credentials rejected"}`,
            )
            .join("; ") +
          ". Tool use and schema output still require a live run.",
      };
    }

    const osrmIdx = result.findIndex((r) => r.id === "osrm");
    const weatherIdx = result.findIndex((r) => r.id === "weather");
    const [osrmProbe, weatherProbe] = await Promise.all([
      (async () => {
        const t0 = performance.now();
        try {
          const r = await fetch(
            "https://router.project-osrm.org/route/v1/driving/4.4777,51.9244;11.5820,48.1351?overview=false",
            { signal: AbortSignal.timeout(3000), cache: "no-store" },
          );
          return { ok: r.ok, ms: Math.round(performance.now() - t0) };
        } catch {
          return { ok: false, ms: Math.round(performance.now() - t0) };
        }
      })(),
      (async () => {
        const t0 = performance.now();
        try {
          const r = await fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=51.9244&longitude=4.4777&current=weather_code",
            { signal: AbortSignal.timeout(3000), cache: "no-store" },
          );
          return { ok: r.ok, ms: Math.round(performance.now() - t0) };
        } catch {
          return { ok: false, ms: Math.round(performance.now() - t0) };
        }
      })(),
    ]);

    if (osrmIdx !== -1) {
      result[osrmIdx] = {
        ...result[osrmIdx],
        status: osrmProbe.ok ? "pass" : "warning",
        detail: osrmProbe.ok
          ? `OSRM demo server reachable (${osrmProbe.ms}ms).`
          : `OSRM unreachable (${osrmProbe.ms}ms); seeded drive-time fallback active.`,
      };
    }
    if (weatherIdx !== -1) {
      result[weatherIdx] = {
        ...result[weatherIdx],
        status: weatherProbe.ok ? "pass" : "warning",
        detail: weatherProbe.ok
          ? `Open-Meteo forecast API reachable (${weatherProbe.ms}ms).`
          : `Open-Meteo unreachable (${weatherProbe.ms}ms); seeded weather fallback active.`,
      };
    }
  }
  return result;
}
