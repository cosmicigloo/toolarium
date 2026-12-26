#!/usr/bin/env node
/**
 * Copies the PDF.js worker, CMaps and standard fonts into public/vendor so the
 * static site never depends on a third-party CDN at runtime.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pdfjs = join(root, "node_modules", "pdfjs-dist");
const vendor = join(root, "public", "vendor");

if (!existsSync(pdfjs)) {
  console.log("[sync-vendor] pdfjs-dist not installed yet — skipping.");
  process.exit(0);
}

mkdirSync(vendor, { recursive: true });

const workerSource = join(pdfjs, "build", "pdf.worker.min.mjs");
const workerTarget = join(vendor, "pdf.worker.min.mjs");
if (existsSync(workerSource)) {
  cpSync(workerSource, workerTarget);
} else {
  console.warn("[sync-vendor] pdf.worker.min.mjs not found in pdfjs-dist/build.");
}

const assets = [
  ["cmaps", join(vendor, "pdfjs", "cmaps")],
  ["standard_fonts", join(vendor, "pdfjs", "standard_fonts")],
];

for (const [name, target] of assets) {
  const source = join(pdfjs, name);
  if (!existsSync(source)) {
    console.warn(`[sync-vendor] ${name} not found in pdfjs-dist.`);
    continue;
  }
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}

console.log("[sync-vendor] PDF.js worker and assets are ready in public/vendor.");
