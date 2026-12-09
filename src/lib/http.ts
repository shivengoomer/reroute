export function errorResponse(error: unknown, status = 400) {
  return Response.json(
    {
      error:
        error instanceof Error
          ? error.message
          : "The request could not be completed.",
    },
    { status },
  );
}
export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 16000) throw new Error("Request too large.");
  return JSON.parse(text);
}
