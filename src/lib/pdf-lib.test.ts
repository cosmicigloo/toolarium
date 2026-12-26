import { describe, expect, it } from "vitest";
import {
  PDFDocument,
  appendPdfPages,
  loadPdfLib,
  pdfBlob,
  resolvePageSelection,
  savePdfBytes,
} from "./pdf-lib";

async function makePdf(pageSizes: Array<[number, number]>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const [width, height] of pageSizes) doc.addPage([width, height]);
  return savePdfBytes(doc);
}

describe("PDF helpers", () => {
  it("loads and saves PDFs created by pdf-lib", async () => {
    const bytes = await makePdf([
      [200, 300],
      [400, 500],
    ]);
    expect(bytes).toBeInstanceOf(Uint8Array);
    const doc = await loadPdfLib(bytes);
    expect(doc.getPageCount()).toBe(2);
    const { width, height } = doc.getPage(1).getSize();
    expect([width, height]).toEqual([400, 500]);
  });

  it("gives a friendly error for corrupted input", async () => {
    await expect(loadPdfLib(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow("could not be read");
  });

  it("appends selected pages in the requested order", async () => {
    const target = await PDFDocument.create();
    target.addPage([100, 100]);
    const source = await PDFDocument.load(
      await makePdf([
        [200, 300],
        [400, 500],
        [600, 700],
      ]),
    );

    const copied = await appendPdfPages(target, source, [3, 1]);
    expect(copied).toBe(2);
    expect(target.getPageCount()).toBe(3);
    expect(target.getPage(1).getSize()).toMatchObject({ width: 600, height: 700 });
    expect(target.getPage(2).getSize()).toMatchObject({ width: 200, height: 300 });

    const all = await PDFDocument.create();
    expect(await appendPdfPages(all, source)).toBe(3);
    expect(all.getPageIndices()).toEqual([0, 1, 2]);
  });

  it("reloads merged output as a valid PDF", async () => {
    const target = await loadPdfLib(await makePdf([[200, 200]]));
    const source = await loadPdfLib(await makePdf([[300, 300], [400, 400]]));
    await appendPdfPages(target, source);
    const result = await savePdfBytes(target);
    const reloaded = await loadPdfLib(result);
    expect(reloaded.getPageCount()).toBe(3);
    expect(reloaded.getPage(2).getSize()).toMatchObject({ width: 400, height: 400 });
  });

  it("resolves page selections with labelled errors", () => {
    expect(resolvePageSelection("1-2, 4", 5)).toEqual([1, 2, 4]);
    expect(resolvePageSelection("", 3)).toEqual([1, 2, 3]);
    expect(() => resolvePageSelection("9", 5)).toThrow("page range: Pages must be between 1 and 5.");
    expect(() => resolvePageSelection("oops", 5, "range")).toThrow("range: “oops” is not a valid page or range.");
  });

  it("wraps bytes in a PDF blob without sharing the buffer", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const blob = pdfBlob(bytes);
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBe(4);
    bytes[0] = 0;
    expect(new Uint8Array(await blob.arrayBuffer())[0]).toBe(37);
  });
});
