import { shipmentInputSchema } from "./saas-contracts";
import { blankIntakeValues, type IntakeValues } from "./intake-contracts";
const labels: Record<string, Exclude<keyof IntakeValues, "routes">> = {
  reference: "reference",
  carrier: "carrier",
  promiseddate: "promisedDate",
  expectedarrival: "expectedArrival",
  totallatefeeusd: "totalLateFeeUsd",
  shipmentreference: "reference",
  customername: "customerName",
  origin: "origin",
  destination: "destination",
  cargovalueusd: "cargoValueUsd",
  deadlinedays: "deadlineDays",
  currentetadays: "currentEtaDays",
  customertier: "customerTier",
  penaltyperdayusd: "penaltyPerDayUsd",
  budgetcapusd: "budgetCapUsd",
  disruptionsummary: "disruptionSummary",
  carriernote: "carrierNote",
};
export function parseLabeledIntake(source: string) {
  const values = blankIntakeValues();
  const evidence: { field: string; quote: string }[] = [];
  const conflicts = new Set<string>();
  for (const line of source.split(/\r?\n/)) {
    const split = line.indexOf(":");
    if (split < 0) continue;
    const name = line
        .slice(0, split)
        .replace(/[^a-z]/gi, "")
        .toLowerCase(),
      value = line.slice(split + 1).trim();
    if (name === "route" && values.routes.length < 8) {
      const parts = value.split("|").map((p) => p.trim());
      if (parts.length === 5) {
        values.routes.push({
          id: parts[0],
          carrier: parts[1],
          mode: parts[2].toLowerCase(),
          priceUsd: parts[3],
          etaDays: parts[4],
        });
        evidence.push({
          field: `routes.${values.routes.length - 1}`,
          quote: line,
        });
      }
      continue;
    }
    const key = Object.hasOwn(labels, name) ? labels[name] : undefined;
    if (!key) continue;
    if (values[key] && values[key] !== value) conflicts.add(key);
    else values[key] = value;
    evidence.push({ field: key, quote: line });
  }
  for (const key of conflicts) {
    if (key in values && key !== "routes") Reflect.set(values, key, "");
  }
  return {
    values,
    evidence,
    warnings: [...conflicts].map(
      (k) =>
        `Conflicting source values for ${k}; enter the correct value before verification.`,
    ),
  };
}
export function decimalCents(raw: string): number {
  const amount = raw.trim().replace(/^\$/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) return NaN;
  const value = amount.replaceAll(",", "");
  const [whole, fraction = ""] = value.split(".");
  const total = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(total) ? total : NaN;
}
function day(raw: string) {
  return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
}
export function validateIntake(v: IntakeValues) {
  const promised = Date.parse(v.promisedDate);
  const arrival = Date.parse(v.expectedArrival);
  const dayMs = 86400000;
  const promisedOffset = day(v.deadlineDays);
  const arrivalOffset = day(v.currentEtaDays);
  const dates = [promised, arrival, ...v.routes.map((route) => Date.parse(route.arrivalDate ?? ""))].filter(Number.isFinite);
  // Anchor calendar dates to a supplied dispatch offset when available.
  const base = Number.isFinite(promised - promisedOffset) ? promised - promisedOffset * dayMs
    : Number.isFinite(arrival - arrivalOffset) ? arrival - arrivalOffset * dayMs
    : Math.min(...dates);
  const dateOffset = (date: number) => (date - base) / dayMs;
  const cap = v.totalLateFeeUsd.trim() ? decimalCents(v.totalLateFeeUsd) : undefined;
  const parsed = shipmentInputSchema.safeParse({
    reference: v.reference,
    customerName: v.customerName,
    origin: v.origin,
    destination: v.destination,
    cargoValueCents: decimalCents(v.cargoValueUsd),
    deadlineDays: v.deadlineDays.trim() ? day(v.deadlineDays) : dateOffset(promised),
    currentEtaDays: v.currentEtaDays.trim() ? day(v.currentEtaDays) : dateOffset(arrival),
    ...(v.carrier ? { carrier: v.carrier } : {}),
    ...(v.promisedDate ? { promisedDate: v.promisedDate } : {}),
    ...(v.expectedArrival ? { expectedArrival: v.expectedArrival } : {}),
    customerTier: v.customerTier,
    penaltyPerDayCents: !v.penaltyPerDayUsd.trim() && cap !== undefined ? cap : decimalCents(v.penaltyPerDayUsd),
    ...(cap === undefined ? {} : { penaltyCapCents: cap }),
    budgetCapCents: decimalCents(v.budgetCapUsd),
    disruptionSummary: v.disruptionSummary,
    carrierNote: v.carrierNote,
    routes: v.routes.map((r) => ({
      id: r.id,
      carrier: r.carrier,
      mode: r.mode,
      priceCents: decimalCents(r.priceUsd),
      etaDays: r.etaDays.trim() ? day(r.etaDays) : dateOffset(Date.parse(r.arrivalDate ?? "")),
    })),
  });
  return parsed.success
    ? { input: parsed.data, issues: [] }
    : {
        input: null,
        issues: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message.includes("NaN")
            ? "Enter an explicit valid amount or whole-day value."
            : i.message,
        })),
      };
}

/** Small bounded RFC4180-style reader: quoted commas, quotes and newlines remain data. */
export function csvRows(source: string) {
  if (source.length > 16000) throw new Error("CSV source is too large.");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
const routeKeys: Record<
  string,
  "id" | "carrier" | "mode" | "priceUsd" | "etaDays"
> = {
  routeid: "id",
  carrier: "carrier",
  mode: "mode",
  priceusd: "priceUsd",
  routepriceusd: "priceUsd",
  etadays: "etaDays",
};
function normalizeLabel(key: string) {
  return key.replace(/[^a-z]/gi, "").toLowerCase();
}
function scalar(value: unknown) {
  return typeof value === "string"
    ? value
    : typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : "";
}
export function parseLocalIntake(source: string) {
  const trimmed = source.trim();
  if (trimmed.startsWith("{")) {
    const raw: unknown = JSON.parse(trimmed);
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw new Error("Use a JSON object with shipment fields and routes.");
    const values = blankIntakeValues(),
      evidence: { field: string; quote: string }[] = [],
      warnings: string[] = [];
    for (const [key, value] of Object.entries(raw)) {
      const mapped = Object.hasOwn(labels, normalizeLabel(key))
        ? labels[normalizeLabel(key)]
        : undefined;
      if (mapped) {
        values[mapped] = scalar(value);
        evidence.push({ field: mapped, quote: JSON.stringify(value) });
      } else if (key === "routes" && Array.isArray(value)) {
        for (const [index, r] of value.slice(0, 8).entries()) {
          if (!r || typeof r !== "object" || Array.isArray(r)) continue;
          const shape = Object.fromEntries(
            Object.entries(r).map(([k, v]) => [normalizeLabel(k), scalar(v)]),
          );
          values.routes.push({
            id: shape.id || shape.routeid || "",
            carrier: shape.carrier || "",
            mode: shape.mode || "",
            priceUsd: shape.priceusd || "",
            etaDays: shape.etadays || "",
          });
          evidence.push({ field: `routes.${index}`, quote: JSON.stringify(r) });
        }
      } else
        warnings.push(`Ignored unsupported JSON field: ${key.slice(0, 60)}.`);
    }
    return { values, evidence, warnings };
  }
  if (
    !source
      .split(/\r?\n/, 1)[0]
      .split(",")
      .some((k) => Object.hasOwn(labels, normalizeLabel(k)))
  )
    return parseLabeledIntake(source);
  const rows = csvRows(source);
  const header = rows[0]?.map(normalizeLabel) ?? [];
  if (
    rows.length > 1 &&
    header.some((k) => Object.hasOwn(labels, k)) &&
    header.length > 1
  ) {
    const values = blankIntakeValues(),
      evidence: { field: string; quote: string }[] = [],
      conflicts = new Set<string>();
    for (const row of rows.slice(1)) {
      const route = {
        id: "",
        carrier: "",
        mode: "",
        priceUsd: "",
        etaDays: "",
      };
      for (let i = 0; i < header.length; i++) {
        const key = Object.hasOwn(labels, header[i])
            ? labels[header[i]]
            : undefined,
          value = (row[i] ?? "").trim();
        if (key && value) {
          if (values[key] && values[key] !== value) conflicts.add(key);
          else values[key] = value;
          evidence.push({ field: key, quote: value });
        }
        const routeKey = Object.hasOwn(routeKeys, header[i])
          ? routeKeys[header[i]]
          : undefined;
        if (routeKey) route[routeKey] = value;
      }
      if (Object.values(route).some(Boolean) && values.routes.length < 8) {
        values.routes.push(route);
        evidence.push({
          field: `routes.${values.routes.length - 1}`,
          quote: row.join(", "),
        });
      }
    }
    for (const key of conflicts) Reflect.set(values, key, "");
    return {
      values,
      evidence,
      warnings: [...conflicts].map(
        (k) => `Conflicting CSV values for ${k}; enter the correct value.`,
      ),
    };
  }
  return parseLabeledIntake(source);
}
