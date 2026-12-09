import { z } from "zod";
import { MongoError } from "mongodb";
export class ServiceError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function errorResponse(error: unknown, status?: number) {
  if (error instanceof z.ZodError)
    return Response.json(
      {
        error: error.issues
          .map(
            (issue) => `${issue.path.join(".") || "Request"}: ${issue.message}`,
          )
          .join("; "),
      },
      { status: 400 },
    );
  if (error instanceof MongoError) return Response.json({error:'The database operation could not complete safely. Please retry.'},{status:503,headers:{'Cache-Control':'no-store'}});
  const code = status ?? (error instanceof ServiceError ? error.status : 400);
  return Response.json(
    {
      error:
        error instanceof Error
          ? error.message
          : "The request could not be completed.",
    },
    { status: code, headers: { "Cache-Control": "no-store" } },
  );
}
export async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new ServiceError("Request body is required.");
  const parts: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.length;
      if (bytes > 32000) {
        await reader.cancel();
        throw new ServiceError("Request too large.", 413);
      }
      parts.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const buffer = new Uint8Array(bytes);
  let offset = 0;
  for (const part of parts) {
    buffer.set(part, offset);
    offset += part.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    throw new ServiceError("Enter valid JSON request data.");
  }
}
