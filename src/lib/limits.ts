export const MAX_STEPS = 10;
export const MAX_OUTPUT_TOKENS = 16000;
export const MAX_INPUT_TOKENS = 100000;
export function checkRunBudget(
  steps: number,
  inputTokens: number,
  outputTokens: number,
) {
  if (
    steps >= MAX_STEPS ||
    inputTokens >= MAX_INPUT_TOKENS ||
    outputTokens >= MAX_OUTPUT_TOKENS
  )
    throw new Error(
      "The analysis reached its safe run limit. Please try again.",
    );
}
