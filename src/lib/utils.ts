export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  const digits = index === 0 ? 0 : decimals;
  return `${value.toFixed(digits).replace(/\.0+$/, "")} ${units[index]}`;
}

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits }).format(value);
}

export function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot < 0) return "";
  return filename.slice(lastDot + 1).toLowerCase();
}

export function safeFilename(name: string, fallback = "file"): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

export function outputFilename(originalName: string, suffix: string, extension: string): string {
  const base = safeFilename(stripExtension(originalName), "file");
  const ext = extension.replace(/^\./, "");
  const tail = suffix ? `-${suffix}` : "";
  return `${base}${tail}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeFilename(filename, "download");
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(text: string, filename: string, mime = "text/plain;charset=utf-8"): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy fallback.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function readFileAsArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

export function readFileAsText(file: Blob): Promise<string> {
  return file.text();
}

export function readFileAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "heic", "heif"]);

export function isImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return IMAGE_EXTENSIONS.has(getExtension(file.name));
}

export function isHeicFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const ext = getExtension(file.name);
  return type === "image/heic" || type === "image/heif" || ext === "heic" || ext === "heif";
}

export function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || getExtension(file.name) === "pdf";
}

export function mimeToExtension(mime: string): string {
  const map: Record<string, string> = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/bmp": "bmp",
    "image/avif": "avif",
    "image/heic": "heic",
    "image/heif": "heif",
    "video/webm": "webm",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
  };
  return map[mime.toLowerCase()] ?? "bin";
}

export type PageRangeResult = { pages: number[]; error: string | null };

/**
 * Parse a human page range such as "1-3, 5, 8-" into sorted unique 1-based pages.
 * An empty input means "all pages".
 */
export function parsePageRanges(input: string, pageCount: number): PageRangeResult {
  const trimmed = input.trim();
  if (pageCount < 1) return { pages: [], error: "There are no pages to select." };
  if (!trimmed) return { pages: Array.from({ length: pageCount }, (_, i) => i + 1), error: null };

  const pages = new Set<number>();
  const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) {
    return { pages: Array.from({ length: pageCount }, (_, i) => i + 1), error: null };
  }

  for (const token of tokens) {
    const match = /^(\d+)(?:\s*-\s*(\d*))?$/.exec(token);
    if (!match) {
      return { pages: [], error: `“${token}” is not a valid page or range.` };
    }
    const start = Number(match[1]);
    const hasDash = token.includes("-");
    const end = hasDash ? (match[2] ? Number(match[2]) : pageCount) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      return { pages: [], error: `Pages must be between 1 and ${pageCount}.` };
    }
    if (start > end) {
      return { pages: [], error: `Range “${token}” runs backwards.` };
    }
    for (let page = start; page <= end; page += 1) pages.add(page);
  }

  return { pages: [...pages].sort((a, b) => a - b), error: null };
}

/** Compact a list of 1-based page numbers into "1-3, 5". */
export function formatPageRanges(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i += 1) {
    const current = sorted[i];
    if (i < sorted.length && current === prev + 1) {
      prev = current;
      continue;
    }
    ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
    if (i < sorted.length) {
      start = current;
      prev = current;
    }
  }
  return ranges.join(", ");
}

export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}
