export function assertIntCents(value: number, label = "amount"): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid integer cents for ${label}.`);
  }
  return value;
}

export function dollarsToCents(dollars: number): number {
  if (!Number.isFinite(dollars) || dollars < 0 || dollars > 10_000_000) {
    throw new Error("Invalid dollar amount.");
  }
  return Math.round(dollars * 100);
}

export function centsToDollars(cents: number): number {
  assertIntCents(cents, "cents");
  return cents / 100;
}

export function formatUsd(cents: number): string {
  assertIntCents(cents, "cents");
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
