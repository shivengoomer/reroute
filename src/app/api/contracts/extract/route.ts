import { z } from "zod";
import {
  extractSlaContractDeterministic,
  extractSlaContractWithAi,
} from "@/lib/sla-contract";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  contractText: z.string().trim().min(10).max(40000),
  mode: z.enum(["ai", "deterministic"]).default("ai"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Provide at least 10 characters of SLA contract text." },
      { status: 400 },
    );
  }

  const result =
    parsed.data.mode === "deterministic"
      ? extractSlaContractDeterministic(parsed.data.contractText)
      : await extractSlaContractWithAi(
          parsed.data.contractText,
          request.signal,
        );

  return Response.json(result);
}
