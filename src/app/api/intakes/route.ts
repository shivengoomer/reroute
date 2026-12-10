import { z } from "zod";
import { requireUser, requirePermission } from "@/lib/auth";
import { listIntakes, createIntake } from "@/lib/intake-service";
import { boundedBody, sourceFromFile } from "@/lib/intake-source";
import { assertOrigin } from "@/lib/security";
import { readJson, errorResponse } from "@/lib/http";
export const runtime = "nodejs";
export const maxDuration = 45;
export async function GET(request: Request) {
  try {
    return Response.json(
      { intakes: await listIntakes(await requireUser(request)) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser(request);
    requirePermission(user, "write");
    let body: unknown;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const bytes = await boundedBody(request);
      const form = await new Response(bytes, {
        headers: { "Content-Type": request.headers.get("content-type") ?? "" },
      }).formData();
      const file = z.instanceof(File).parse(form.get("file"));
      body = {
        sourceName: file.name,
        sourceText: await sourceFromFile(file),
        extractor: form.get("extractor"),
      };
    } else body = await readJson(request);
    const input = z
      .object({
        sourceText: z.string().trim().min(10).max(16000),
        sourceName: z.string().trim().min(1).max(120),
        extractor: z.enum(["labeled_text", "ai"]),
      })
      .strict()
      .parse(body);
    return Response.json(
      {
        intake: await createIntake(
          user,
          input.sourceText,
          input.sourceName,
          input.extractor,
          request.signal,
        ),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
