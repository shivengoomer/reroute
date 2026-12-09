import { getScenario } from "@/data/scenarios";
import { compare } from "./policy";
import { assertExact, bookingId, verify, type Claims } from "./security";
import type { Booking, Scenario } from "./contracts";
export function mockBook(
  approvalToken: string,
  routeId: string,
  costCents: number,
  capability: Claims,
  scenario?: Scenario,
): Booking {
  const approved = verify(approvalToken, "approval");
  assertExact(approved, routeId, costCents);
  if (
    capability.scope !== "booking" ||
    capability.workspaceId !== approved.workspaceId ||
    capability.revision !== approved.revision ||
    capability.runId !== approved.runId ||
    capability.scenarioId !== approved.scenarioId ||
    capability.session !== approved.session
  )
    throw new Error("Booking capability denied.");
  const choice = compare(scenario ?? getScenario(approved.scenarioId)).chosen;
  if (
    !choice ||
    choice.routeId !== routeId ||
    choice.bookingCostCents !== costCents
  )
    throw new Error("The quote is no longer eligible.");
  // The mock is a pure function. A real carrier needs durable idempotency storage.
  return {
    bookingId: bookingId(approved),
    runId: approved.runId,
    scenarioId: approved.scenarioId,
    routeId,
    carrier: choice.carrier,
    costCents,
    etaDays: choice.etaDays,
    status: "confirmed",
    simulated: true,
  };
}
