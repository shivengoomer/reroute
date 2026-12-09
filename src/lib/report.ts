import { reportSchema, type DecisionReport } from "./contracts";
export async function validatedReport(
  produce: (attempt: number, lastError: string) => Promise<unknown>,
  verify: (report: DecisionReport) => DecisionReport,
): Promise<DecisionReport> {
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return verify(reportSchema.parse(await produce(attempt, lastError)));
    } catch (error) {
      lastError =
        error instanceof Error
          ? error.message.slice(0, 400)
          : "Invalid report.";
    }
  }
  throw new Error(
    "The model report failed validation after one repair. No booking was made. Please retry.",
  );
}
