import { describe, expect, it } from "vitest";
import {
  clamp,
  cn,
  errorMessage,
  formatBytes,
  formatNumber,
  formatPageRanges,
  getExtension,
  mimeToExtension,
  outputFilename,
  parsePageRanges,
  safeFilename,
  stripExtension,
} from "./utils";

describe("string and formatting helpers", () => {
  it("joins truthy class names", () => {
    expect(cn("a", false, undefined, "b", null, "")).toBe("a b");
  });

  it("clamps numbers and handles NaN", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
    expect(clamp(Number.NaN, 2, 8)).toBe(2);
  });

  it("formats byte sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(-10)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1024 * 1024)).toBe("1 MB");
    expect(formatBytes(1024 ** 3 * 1.25)).toBe("1.3 GB");
    expect(formatBytes(Number.NaN)).toBe("0 B");
  });

  it("formats numbers without trailing noise", () => {
    expect(formatNumber(1234.567, 2)).toBe("1,234.57");
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("0");
  });

  it("strips extensions safely", () => {
    expect(stripExtension("photo.final.png")).toBe("photo.final");
    expect(stripExtension("README")).toBe("README");
    expect(stripExtension(".gitignore")).toBe(".gitignore");
    expect(getExtension("photo.FINAL.PNG")).toBe("png");
    expect(getExtension("README")).toBe("");
  });

  it("sanitises filenames and output names", () => {
    expect(safeFilename('my: "file"/name?*.pdf')).toBe("my- -file--name--.pdf");
    expect(safeFilename("   ...")).toBe("file");
    expect(safeFilename("...hidden")).toBe("hidden");
    expect(outputFilename("My Report.pdf", "compressed", ".pdf")).toBe("My Report-compressed.pdf");
    expect(outputFilename("archive.tar.gz", "", "zip")).toBe("archive.tar.zip");
  });

  it("maps mime types to extensions", () => {
    expect(mimeToExtension("application/pdf")).toBe("pdf");
    expect(mimeToExtension("image/jpeg")).toBe("jpg");
    expect(mimeToExtension("image/webp")).toBe("webp");
    expect(mimeToExtension("video/webm")).toBe("webm");
    expect(mimeToExtension("application/x-unknown")).toBe("bin");
  });

  it("unwraps errors", () => {
    expect(errorMessage(new Error("Boom"))).toBe("Boom");
    expect(errorMessage("Nope")).toBe("Nope");
    expect(errorMessage(null, "Fallback")).toBe("Fallback");
    expect(errorMessage(new Error(""))).toBe("Something went wrong.");
  });
});

describe("parsePageRanges", () => {
  it("returns every page for empty input", () => {
    expect(parsePageRanges("", 4)).toEqual({ pages: [1, 2, 3, 4], error: null });
    expect(parsePageRanges("   ", 3)).toEqual({ pages: [1, 2, 3], error: null });
  });

  it("parses single pages, ranges and open-ended ranges", () => {
    expect(parsePageRanges("1-3, 5, 8-", 10)).toEqual({
      pages: [1, 2, 3, 5, 8, 9, 10],
      error: null,
    });
    expect(parsePageRanges("2; 2, 1-2", 3)).toEqual({ pages: [1, 2], error: null });
    expect(parsePageRanges("3-3", 5)).toEqual({ pages: [3], error: null });
  });

  it("rejects malformed, backwards and out-of-bounds ranges", () => {
    expect(parsePageRanges("abc", 5).error).toContain("not a valid page");
    expect(parsePageRanges("1--2", 5).error).toContain("not a valid page");
    expect(parsePageRanges("4-2", 5).error).toContain("runs backwards");
    expect(parsePageRanges("0-2", 5).error).toContain("between 1 and 5");
    expect(parsePageRanges("2-9", 5).error).toContain("between 1 and 5");
    expect(parsePageRanges("1, 6", 5).error).toContain("between 1 and 5");
    expect(parsePageRanges("1-2", 0).error).toBe("There are no pages to select.");
  });
});

describe("formatPageRanges", () => {
  it("compacts sorted unique pages into ranges", () => {
    expect(formatPageRanges([1, 2, 3, 5, 8, 9, 10])).toBe("1-3, 5, 8-10");
    expect(formatPageRanges([3, 1, 2, 2])).toBe("1-3");
    expect(formatPageRanges([4])).toBe("4");
    expect(formatPageRanges([])).toBe("");
  });

  it("round-trips with parsePageRanges", () => {
    const input = [1, 2, 4, 7, 8, 9];
    const formatted = formatPageRanges(input);
    expect(formatted).toBe("1-2, 4, 7-9");
    expect(parsePageRanges(formatted, 9).pages).toEqual(input);
  });
});
