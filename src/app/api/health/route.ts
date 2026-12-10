import { modelRoutes } from "@/lib/model-router";
export const runtime = "nodejs";

export async function GET() {
  const signingSecret =
    process.env.APPROVAL_SECRET ?? process.env.REROUTE_SIGNING_SECRET;
  const modelConfigured = Boolean(
    modelRoutes("analysis").length > 0 && (signingSecret?.length ?? 0) >= 32,
  );
  const tracingConfigured = Boolean(
    process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY,
  );
  const publicDemoEnabled =
    process.env.LIVE_RUNS_ENABLED === "true" ||
    process.env.PUBLIC_DEMO_ENABLED === "true";
  const missing = [
    "AI_PROVIDER_ROUTE",
    "APPROVAL_SECRET",
    "LANGFUSE_PUBLIC_KEY",
    "LANGFUSE_SECRET_KEY",
  ].filter((key) => {
    if (key === "AI_PROVIDER_ROUTE") return !modelRoutes("analysis").length;
    if (key === "APPROVAL_SECRET") return !signingSecret;
    return !process.env[key];
  });

  return Response.json({
    status: "ok",
    version: process.env.npm_package_version ?? "0.1.0",
    configured:
      modelConfigured &&
      process.env.PREVIEW_ONLY !== "true" &&
      process.env.LIVE_RUNS_ENABLED === "true",
    modelConfigured,
    tracingConfigured,
    publicDemoEnabled,
    missing,
    model: modelRoutes("analysis")[0]?.model ?? "No model route configured",
    routes: modelRoutes("analysis"),
    intakeMode: "local-parser-first",
  });
}
