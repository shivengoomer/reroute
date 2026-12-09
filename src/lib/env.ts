import { z } from "zod";

export const envSchema = z.object({
  GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY is required."),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  APPROVAL_SECRET: z
    .string()
    .min(32, "APPROVAL_SECRET must be at least 32 characters."),
  LANGFUSE_PUBLIC_KEY: z.string().min(1, "LANGFUSE_PUBLIC_KEY is required."),
  LANGFUSE_SECRET_KEY: z.string().min(1, "LANGFUSE_SECRET_KEY is required."),
  LANGFUSE_BASEURL: z
    .string()
    .url("LANGFUSE_BASEURL must be a valid URL.")
    .default("https://cloud.langfuse.com"),
  LIVE_RUNS_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(
  source: Record<string, string | undefined> = process.env,
): AppEnv {
  const normalized = {
    ...source,
    APPROVAL_SECRET:
      source.APPROVAL_SECRET ?? source.REROUTE_SIGNING_SECRET,
    LANGFUSE_BASEURL:
      source.LANGFUSE_BASEURL ?? source.LANGFUSE_BASE_URL,
    LIVE_RUNS_ENABLED:
      source.LIVE_RUNS_ENABLED ?? source.PUBLIC_DEMO_ENABLED ?? "false",
  };
  const parsed = envSchema.safeParse(normalized);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(
      `Missing or invalid environment configuration. Set required variables in .env.local (see .env.example): ${details}`,
    );
  }
  return parsed.data;
}
