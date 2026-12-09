import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { z } from "zod";
const tokenSchema = z
  .object({
    workspaceId: z.string().default("demo"),
    revision: z.number().int().nonnegative().default(0),
    kind: z.enum(["session", "mcp", "proposal", "approval"]),
    runId: z.string(),
    scenarioId: z.string(),
    routeId: z.string(),
    costCents: z.number().int().nonnegative(),
    session: z.string(),
    scope: z.enum(["none", "analysis", "booking"]),
    expiry: z.number().int(),
  })
  .strict();
export type Claims = z.infer<typeof tokenSchema>;
function secret() {
  const value =
    process.env.APPROVAL_SECRET ?? process.env.REROUTE_SIGNING_SECRET;
  if (!value || value.length < 32)
    throw new Error(
      "APPROVAL_SECRET (or REROUTE_SIGNING_SECRET) must contain at least 32 characters.",
    );
  return value;
}
function digest(value: string) {
  return createHmac("sha256", secret()).update(value).digest();
}
export function sign(claims: Claims) {
  const payload = Buffer.from(
    JSON.stringify(tokenSchema.parse(claims)),
  ).toString("base64url");
  return `${payload}.${digest(payload).toString("base64url")}`;
}
export function verify(token: string, kind: Claims["kind"]): Claims {
  if (token.length > 8000) throw new Error("Invalid approval token.");
  const parts = token.split(".");
  if (parts.length !== 2) throw new Error("Invalid approval token.");
  const signature = Buffer.from(parts[1], "base64url");
  const expected = digest(parts[0]);
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(signature, expected)
  )
    throw new Error("Invalid approval signature.");
  const claims = tokenSchema.parse(
    JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")),
  );
  if (claims.kind !== kind || claims.expiry <= Date.now())
    throw new Error(
      "Approval expired or has the wrong scope. Please run a fresh analysis.",
    );
  return claims;
}
export function claims(
  kind: Claims["kind"],
  values: Partial<Claims> = {},
): Claims {
  return {
    kind,
    workspaceId: "demo",
    revision: 0,
    runId: randomUUID(),
    scenarioId: "",
    routeId: "",
    costCents: 0,
    session: "",
    scope: "none",
    expiry: Date.now() + 600000,
    ...values,
  };
}
export function sessionFor(request: Request) {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("reroute_session="))
    ?.slice("reroute_session=".length);
  if (!cookie) throw new Error("Refresh this page before continuing.");
  return verify(cookie, "session").runId;
}
export function assertOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(request.url).origin]);
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);
  if (!origin || !allowed.has(origin))
    throw new Error("This action must come from the Reroute page.");
}
export function assertExact(
  claim: Claims,
  routeId: string,
  costCents: number,
  session?: string,
) {
  if (
    claim.routeId !== routeId ||
    claim.costCents !== costCents ||
    (session !== undefined && claim.session !== session)
  )
    throw new Error(
      "The approved route or price changed. Please review again.",
    );
}
export function bookingId(claim: Claims) {
  return `MOCK-${digest(`${claim.runId}:${claim.scenarioId}:${claim.routeId}:${claim.costCents}`).toString("hex").slice(0, 16).toUpperCase()}`;
}
