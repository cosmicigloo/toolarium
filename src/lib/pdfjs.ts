import * as pdfjs from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { assetPath } from "@/content/site";
import { createCanvas, canvasToBlob, type OutputMime } from "./image";

pdfjs.GlobalWorkerOptions.workerSrc = assetPath("/vendor/pdf.worker.min.mjs");

export type { PDFDocumentProxy, PDFPageProxy };
export type PdfDocumentProxy = PDFDocumentProxy;

export function isPdfPasswordError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: string; code?: number; message?: string };
  return (
    candidate.name === "PasswordException" ||
    candidate.code === 1 ||
    candidate.code === 2 ||
    /password/i.test(candidate.message ?? "")
  );
}

export function describePdfError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (isPdfPasswordError(error)) return "This PDF is password-protected. Enter its password to continue.";
  if (/invalid pdf/i.test(message)) return "That file doesn’t look like a valid PDF.";
  if (/missing pdf/i.test(message)) return "The PDF data is missing or empty.";
  return "This PDF could not be opened. It may be corrupted or use an unsupported feature.";
}

export type LoadPdfOptions = {
  password?: string;
  /** Optional progress callback receiving loaded page count. */
  onProgress?: (loaded: number, total: number) => void;
};

/** Load a PDF with PDF.js. Always passes a copy so the caller keeps its bytes. */
export async function loadPdf(bytes: Uint8Array, options: LoadPdfOptions = {}): Promise<PDFDocumentProxy> {
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    password: options.password,
    cMapUrl: assetPath("/vendor/pdfjs/cmaps/"),
    cMapPacked: true,
    standardFontDataUrl: assetPath("/vendor/pdfjs/standard_fonts/"),
  });

  if (options.onProgress) {
    task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      options.onProgress?.(loaded, total);
    };
  }

  return task.promise;
}

export async function renderPdfPage(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  existingCanvas?: HTMLCanvasElement,
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number; page: PDFPageProxy }> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = existingCanvas ?? createCanvas(viewport.width, viewport.height);
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const renderTask = page.render({ canvas, viewport });
  await renderTask.promise;
  return { canvas, width: viewport.width, height: viewport.height, page };
}

/** Render a page into an image blob. */
export async function renderPdfPageToBlob(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  mime: OutputMime,
  quality = 0.92,
): Promise<Blob> {
  const { canvas } = await renderPdfPage(pdf, pageNumber, scale);
  return canvasToBlob(canvas, mime, quality);
}

export async function getPageText(pdf: PDFDocumentProxy, pageNumber: number): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();
  const parts: string[] = [];
  for (const item of content.items) {
    if (item && typeof item === "object" && "str" in item) {
      parts.push(String(item.str));
      if ("hasEOL" in item && item.hasEOL) parts.push("\n");
      else parts.push(" ");
    }
  }
  return parts.join("").replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
}

export type PdfSearchMatch = {
  page: number;
  count: number;
  snippet: string;
};

/** Search all pages for a literal phrase and return matches with snippets. */
export async function searchPdf(pdf: PDFDocumentProxy, query: string, maxResults = 50): Promise<PdfSearchMatch[]> {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const results: PdfSearchMatch[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const text = await getPageText(pdf, pageNumber);
    const haystack = text.toLowerCase();
    if (!haystack.includes(needle)) continue;
    let count = 0;
    let index = haystack.indexOf(needle);
    let firstIndex = -1;
    while (index !== -1) {
      count += 1;
      if (firstIndex === -1) firstIndex = index;
      index = haystack.indexOf(needle, index + needle.length);
    }
    const start = Math.max(0, firstIndex - 42);
    const end = Math.min(text.length, firstIndex + needle.length + 70);
    const snippet = `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ").trim()}${end < text.length ? "…" : ""}`;
    results.push({ page: pageNumber, count, snippet });
    if (results.length >= maxResults) break;
  }

  return results;
}

export async function destroyPdf(pdf: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!pdf) return;
  try {
    await pdf.loadingTask.destroy();
  } catch {
    try {
      await pdf.cleanup();
    } catch {
      // Already destroyed.
    }
  }
}
