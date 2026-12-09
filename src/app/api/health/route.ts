export const runtime = "nodejs";
export async function GET() {
  const modelConfigured = Boolean(
    process.env.GROQ_API_KEY &&
    (process.env.REROUTE_SIGNING_SECRET?.length ?? 0) >= 32,
  );
  const tracingConfigured = Boolean(
    process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY,
  );
  const publicDemoEnabled = process.env.PUBLIC_DEMO_ENABLED === "true";
  const missing = [
    "GROQ_API_KEY",
    "REROUTE_SIGNING_SECRET",
    "LANGFUSE_PUBLIC_KEY",
    "LANGFUSE_SECRET_KEY",
  ].filter((key) => !process.env[key]);
  return Response.json({
    configured:
      modelConfigured &&
      process.env.PREVIEW_ONLY !== "true" &&
      (!process.env.VERCEL || publicDemoEnabled),
    modelConfigured,
    tracingConfigured,
    publicDemoEnabled,
    missing,
    model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
  });
}
