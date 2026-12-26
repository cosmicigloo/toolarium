import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { parsePageRanges } from "./utils";

export { PDFDocument, degrees };

export async function loadPdfLib(bytes: Uint8Array, password?: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, password !== undefined ? { password } : undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/encrypted|password/i.test(message)) {
      throw new Error("This PDF is password-protected. Password-protected files aren’t supported in this tool yet.");
    }
    throw new Error("This PDF could not be read. It may be corrupted or damaged.");
  }
}

export async function savePdfBytes(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({ useObjectStreams: true });
}

/** Add pages from one source PDF into a target PDF. */
export async function appendPdfPages(
  target: PDFDocument,
  source: PDFDocument,
  pageNumbers?: number[],
): Promise<number> {
  const indices = (pageNumbers ?? source.getPageIndices().map((index) => index + 1)).map((page) => page - 1);
  const copied = await target.copyPages(source, indices);
  copied.forEach((page) => target.addPage(page));
  return copied.length;
}

/**
 * Split a range string ("1-3, 5") into 1-based page numbers, throwing a friendly
 * error when invalid.
 */
export function resolvePageSelection(rangeInput: string, pageCount: number, label = "page range"): number[] {
  const parsed = parsePageRanges(rangeInput, pageCount);
  if (parsed.error) throw new Error(`${label}: ${parsed.error}`);
  return parsed.pages;
}

export function pdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}
