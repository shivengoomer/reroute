import { getDocumentProxy, extractText } from "unpdf";
import { ServiceError } from "./http";
export const MAX_INTAKE_BYTES = 2_100_000;
export async function boundedBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new ServiceError("Provide a document or source text.");
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const p = await reader.read();
      if (p.done) break;
      size += p.value.length;
      if (size > MAX_INTAKE_BYTES) {
        await reader.cancel();
        throw new ServiceError("Upload a document smaller than 2 MB.", 413);
      }
      parts.push(p.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const p of parts) {
    bytes.set(p, offset);
    offset += p.length;
  }
  return bytes;
}
export async function sourceFromFile(file: File) {
  if (file.size > 2_000_000)
    throw new ServiceError("Upload a document smaller than 2 MB.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text: string;
  if (/\.pdf$/i.test(file.name)) {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
      throw new ServiceError("This file is not a valid PDF.");
    const pdf = await getDocumentProxy(bytes, { useWorkerFetch: false });
    try {
      if (pdf.numPages > 12)
        throw new ServiceError("Use a PDF with at most 12 pages.");
      text = (await extractText(pdf, { mergePages: true })).text;
    } finally {
      await pdf.loadingTask.destroy();
    }
  } else if (/\.(txt|csv|json)$/i.test(file.name))
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  else
    throw new ServiceError("Use a text-based PDF, TXT, CSV or JSON document.");
  if (!text.trim())
    throw new ServiceError(
      "No readable text found. Scanned PDFs need OCR; paste the carrier text or enter facts manually.",
    );
  if (text.length > 16000)
    throw new ServiceError(
      "Use a shorter document (up to 16,000 text characters).",
    );
  return text;
}
