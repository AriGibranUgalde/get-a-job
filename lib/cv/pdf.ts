import { redactContacts } from "@/lib/cv/redact";

export const CV_ERRORS = ["not_pdf", "too_big", "too_many_pages", "no_text", "unreadable"] as const;
export type CvError = (typeof CV_ERRORS)[number];

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 10;
const MIN_CHARS = 200;
export const MAX_CHARS = 8000;

export function validateCvFile(file: { type: string; size: number }): CvError | null {
  if (file.type !== "application/pdf") return "not_pdf";
  return file.size > MAX_BYTES ? "too_big" : null;
}

export function prepareCvText(raw: string): { text: string } | { error: CvError } {
  const text = redactContacts(raw).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return text.length < MIN_CHARS ? { error: "no_text" } : { text: text.slice(0, MAX_CHARS) };
}

export class CvReadError extends Error {
  constructor(readonly code: CvError) {
    super(code);
  }
}

async function openPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
}

export async function drawFirstPage(file: File, canvas: HTMLCanvasElement, width = 900): Promise<void> {
  const task = await openPdf(file);
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport }).promise;
  } finally {
    await task.destroy();
  }
}

export async function extractPdfText(file: File): Promise<string> {
  const task = await openPdf(file);
  try {
    const doc = await task.promise;
    if (doc.numPages > MAX_PAGES) throw new CvReadError("too_many_pages");
    const pages: string[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const content = await (await doc.getPage(number)).getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")).join(""));
    }
    return pages.join("\n");
  } catch (error) {
    throw error instanceof CvReadError ? error : new CvReadError("unreadable");
  } finally {
    await task.destroy();
  }
}
