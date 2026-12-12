import { APICallError, RetryError, type LanguageModel } from "ai";
import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { ServiceError } from "./http";
export type ModelTask = "intake" | "analysis" | "report";
export type ModelRoute = { provider: "groq" | "google"; model: string };
export type RouteReceipt = ModelRoute & {
  task: ModelTask;
  outcome: "selected" | "fallback" | "succeeded";
  attempt: number;
};
type RouterEnvironment = Record<string, string | undefined>;
/** Only configured routes are eligible. No automatic paid gateway or credential discovery. */
export function modelRoutes(
  task: ModelTask,
  env: RouterEnvironment = process.env,
): ModelRoute[] {
  const routes: ModelRoute[] = [];
  const groqModel =
    env[`GROQ_${task.toUpperCase()}_MODEL`] ||
    env.GROQ_MODEL ||
    "openai/gpt-oss-120b";
  const googleModel =
    env[`GEMINI_${task.toUpperCase()}_MODEL`] || env.GEMINI_MODEL;
  if (env.GROQ_API_KEY) routes.push({ provider: "groq", model: groqModel });
  if ((env.GEMINI_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY) && googleModel)
    routes.push({ provider: "google", model: googleModel });
  if (env.AI_PRIMARY_PROVIDER === "google") routes.reverse();
  if (
    env.GROQ_API_KEY &&
    env.GROQ_FALLBACK_MODEL &&
    env.GROQ_FALLBACK_MODEL !== groqModel
  )
    routes.push({ provider: "groq", model: env.GROQ_FALLBACK_MODEL });
  return routes.slice(0, 2);
}
export function providerStatus(error: unknown) {
  const original = RetryError.isInstance(error) ? error.lastError : error;
  return APICallError.isInstance(original) ? original.statusCode : undefined;
}
export function providerFailure(error: unknown): boolean {
  if (RetryError.isInstance(error)) return providerFailure(error.lastError);
  if (APICallError.isInstance(error))
    return (
      error.statusCode === 401 ||
      error.statusCode === 403 ||
      error.statusCode === 408 ||
      error.statusCode === 429 ||
      (error.statusCode ?? 0) >= 500
    );
  return (
    error instanceof Error &&
    ["TypeError", "TimeoutError", "AI_LoadAPIKeyError"].includes(error.name)
  );
}
export async function routeAttempts<T>(
  routes: ModelRoute[],
  execute: (route: ModelRoute, index: number) => Promise<T>,
  signal: AbortSignal,
  onRoute?: (route: ModelRoute, index: number, fallback: boolean) => void,
): Promise<{ value: T; route: ModelRoute; attempt: number }> {
  if (!routes.length)
    throw new ServiceError(
      "No AI route is configured. Add a Groq key or a Gemini key plus model; local parsing and deterministic comparisons remain available.",
      503,
    );
  for (let i = 0; i < Math.min(routes.length, 2); i++) {
    signal.throwIfAborted();
    const route = routes[i];
    onRoute?.(route, i, i > 0);
    try {
      const value = await execute(route, i);
      signal.throwIfAborted();
      return { value, route, attempt: i + 1 };
    } catch (error) {
      signal.throwIfAborted();
      if (i + 1 >= Math.min(routes.length, 2) || !providerFailure(error))
        throw error;
    }
  }
  throw new ServiceError(
    "Configured AI routes could not complete this request.",
    503,
  );
}
export async function withModelRoute<T>(
  task: ModelTask,
  execute: (
    model: LanguageModel,
    route: ModelRoute,
    signal: AbortSignal,
  ) => Promise<T>,
  signal: AbortSignal,
  onReceipt?: (receipt: RouteReceipt) => void,
) {
  const result = await routeAttempts(
    modelRoutes(task),
    async (route) => {
      const model =
        route.provider === "groq"
          ? createGroq({ apiKey: process.env.GROQ_API_KEY })(route.model)
          : createGoogleGenerativeAI({
              apiKey:
                process.env.GEMINI_API_KEY ||
                process.env.GOOGLE_GENERATIVE_AI_API_KEY,
            })(route.model);
      return execute(
        model,
        route,
        AbortSignal.any([signal, AbortSignal.timeout(40000)]),
      );
    },
    signal,
    (route, index, fallback) =>
      onReceipt?.({
        ...route,
        task,
        attempt: index + 1,
        outcome: fallback ? "fallback" : "selected",
      }),
  );
  onReceipt?.({
    ...result.route,
    task,
    attempt: result.attempt,
    outcome: "succeeded",
  });
  return result.value;
}
