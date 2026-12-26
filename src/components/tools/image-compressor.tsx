"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileArchive, Gauge, ImagePlus, Loader2, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { canvasToBlob, decodeImageFile, drawToCanvas, type OutputMime } from "@/lib/image";
import {
  downloadBlob,
  errorMessage,
  formatBytes,
  getExtension,
  isImageFile,
  outputFilename,
} from "@/lib/utils";
import { downloadZip } from "@/lib/zip";

type SourceItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  objectUrl: boolean;
};

type CompressResult = {
  id: string;
  sourceName: string;
  name: string;
  blob: Blob;
  url: string;
  originalSize: number;
  newSize: number;
  width: number;
  height: number;
  formatLabel: string;
};

type FormatChoice = "original" | "jpeg" | "webp" | "png";

function makeId(): string {
  return `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function resolveMime(fileName: string, choice: FormatChoice): OutputMime {
  if (choice === "jpeg") return "image/jpeg";
  if (choice === "webp") return "image/webp";
  if (choice === "png") return "image/png";
  const ext = getExtension(fileName);
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "png") return "image/png";
  return "image/jpeg";
}

function extensionFor(mime: OutputMime): string {
  return mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
}

function labelFor(mime: OutputMime): string {
  return mime === "image/jpeg" ? "JPG" : mime === "image/webp" ? "WebP" : "PNG";
}

export function ImageCompressor() {
  const [items, setItems] = useState<SourceItem[]>([]);
  const [results, setResults] = useState<CompressResult[]>([]);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState("");
  const [format, setFormat] = useState<FormatChoice>("original");
  const [quality, setQuality] = useState(0.75);
  const [maxWidth, setMaxWidth] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const itemsRef = useRef(items);
  const resultsRef = useRef(results);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) if (item.objectUrl) URL.revokeObjectURL(item.previewUrl);
      for (const result of resultsRef.current) URL.revokeObjectURL(result.url);
    };
  }, []);

  function clearResults() {
    setResults((current) => {
      for (const result of current) URL.revokeObjectURL(result.url);
      return [];
    });
  }

  async function handleFiles(files: File[]) {
    setAdding(true);
    setError(null);
    setSuccess(null);
    const added: SourceItem[] = [];
    const problems: string[] = [];
    for (const file of files) {
      if (!isImageFile(file)) {
        problems.push(`“${file.name}” is not an image.`);
        continue;
      }
      try {
        const decoded = await decodeImageFile(file);
        added.push({
          id: makeId(),
          file,
          name: file.name,
          size: file.size,
          width: decoded.width,
          height: decoded.height,
          previewUrl: decoded.wasHeic ? decoded.canvas.toDataURL("image/jpeg", 0.6) : URL.createObjectURL(file),
          objectUrl: !decoded.wasHeic,
        });
      } catch (err) {
        problems.push(`“${file.name}”: ${errorMessage(err, "could not be decoded.")}`);
      }
    }
    if (added.length > 0) {
      setItems((current) => [...current, ...added]);
      clearResults();
    }
    if (problems.length > 0) setError(problems.join(" "));
    setAdding(false);
  }

  function removeItem(id: string) {
    setItems((current) => {
      const target = current.find((item) => item.id === id);
      if (target?.objectUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
    clearResults();
  }

  function clearAll() {
    for (const item of items) if (item.objectUrl) URL.revokeObjectURL(item.previewUrl);
    setItems([]);
    clearResults();
    setError(null);
    setSuccess(null);
  }

  async function compress() {
    if (items.length === 0) {
      setError("Add at least one image first.");
      return;
    }
    const parsedMaxWidth = maxWidth.trim() ? Math.max(16, Math.round(Number(maxWidth))) : 0;
    if (maxWidth.trim() && !Number.isFinite(parsedMaxWidth)) {
      setError("Max width must be a number.");
      return;
    }
    setWorking(true);
    setError(null);
    setSuccess(null);
    clearResults();
    const nextResults: CompressResult[] = [];
    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setProgress(`Compressing ${i + 1} of ${items.length}…`);
        const decoded = await decodeImageFile(item.file);
        const mime = resolveMime(item.name, format);
        const ratio = parsedMaxWidth > 0 && decoded.width > parsedMaxWidth ? parsedMaxWidth / decoded.width : 1;
        const targetW = Math.max(1, Math.round(decoded.width * ratio));
        const targetH = Math.max(1, Math.round(decoded.height * ratio));
        const canvas = drawToCanvas(decoded.canvas, decoded.width, decoded.height, targetW, targetH, mime);
        const blob = await canvasToBlob(canvas, mime, quality);
        nextResults.push({
          id: item.id,
          sourceName: item.name,
          name: outputFilename(item.name, "compressed", extensionFor(mime)),
          blob,
          url: URL.createObjectURL(blob),
          originalSize: item.size,
          newSize: blob.size,
          width: targetW,
          height: targetH,
          formatLabel: labelFor(mime),
        });
      }
      setResults(nextResults);
      const totalBefore = nextResults.reduce((sum, item) => sum + item.originalSize, 0);
      const totalAfter = nextResults.reduce((sum, item) => sum + item.newSize, 0);
      const saved = totalBefore - totalAfter;
      if (saved > 0) {
        setSuccess(
          `Compressed ${nextResults.length} image${nextResults.length === 1 ? "" : "s"} — saved ${formatBytes(saved)} (${Math.round((saved / totalBefore) * 100)}%).`,
        );
      } else {
        setSuccess(`Compressed ${nextResults.length} image${nextResults.length === 1 ? "" : "s"}. Try a lower quality or WebP/JPG for bigger savings.`);
      }
    } catch (err) {
      for (const result of nextResults) URL.revokeObjectURL(result.url);
      setError(errorMessage(err, "The images could not be compressed."));
    } finally {
      setWorking(false);
      setProgress("");
    }
  }

  async function downloadAll() {
    if (results.length === 0) return;
    setZipping(true);
    try {
      await downloadZip(
        results.map((result) => ({ name: result.name, blob: result.blob })),
        "compressed-images.zip",
      );
    } catch (err) {
      setError(errorMessage(err, "The ZIP could not be created."));
    } finally {
      setZipping(false);
    }
  }

  const totalSaved = results.reduce((sum, item) => sum + Math.max(0, item.originalSize - item.newSize), 0);

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Gauge size={17} className="text-cosmic" aria-hidden="true" /> Compress images
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 ? (
            <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm" disabled={working}>
              Clear all
            </button>
          ) : null}
          <button type="button" onClick={compress} disabled={working || adding || items.length === 0} className="btn btn-cosmic btn-sm" data-testid="compress-button">
            {working ? <Busy label={progress || "Compressing…"} /> : <><Gauge size={14} aria-hidden="true" /> Compress</>}
          </button>
        </div>
      </div>

      <div className="workspace-body space-y-4">
        <FileDropzone
          accept="image/*,.heic,.heif"
          multiple
          onFiles={handleFiles}
          disabled={adding || working}
          compact={items.length > 0}
          title={adding ? "Reading images…" : items.length > 0 ? "Add more images" : "Drop images here, or click to browse"}
          hint="JPG, PNG, WebP, GIF, AVIF and HEIC images are supported. Compare sizes before and after, then download the ones you like."
          icon={adding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={21} aria-hidden="true" />}
          testId="compressor-dropzone"
        />

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {items.length > 0 ? (
          <>
            <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3.5 sm:grid-cols-3">
              <div>
                <label htmlFor="compress-format" className="label">
                  Output format
                </label>
                <select
                  id="compress-format"
                  value={format}
                  onChange={(event) => setFormat(event.target.value as FormatChoice)}
                  className="select select-sm"
                >
                  <option value="original">Keep original (HEIC → JPG)</option>
                  <option value="jpeg">JPG — smallest for photos</option>
                  <option value="webp">WebP — great all-rounder</option>
                  <option value="png">PNG — lossless</option>
                </select>
              </div>
              <div>
                <label htmlFor="compress-quality" className="label">
                  Quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="compress-quality"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="range"
                  disabled={format === "png"}
                />
                {format === "png" ? <p className="mt-0.5 text-[0.7rem] text-ink-3">PNG is lossless — quality doesn’t apply.</p> : null}
              </div>
              <div>
                <label htmlFor="compress-max-width" className="label">
                  Max width (optional)
                </label>
                <input
                  id="compress-max-width"
                  type="number"
                  min={16}
                  value={maxWidth}
                  onChange={(event) => setMaxWidth(event.target.value)}
                  placeholder="Original width"
                  className="input input-sm"
                  inputMode="numeric"
                />
              </div>
            </div>

            <ul className="space-y-2">
              {items.map((item, index) => (
                <li key={item.id} className="file-row">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cosmic-soft font-mono text-xs font-bold text-cosmic-ink">
                    {index + 1}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.previewUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg border border-line bg-white object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink" title={item.name}>
                      {item.name}
                    </p>
                    <p className="text-[0.72rem] text-ink-3">
                      {item.width} × {item.height} px · {formatBytes(item.size)}
                    </p>
                  </div>
                  <button type="button" onClick={() => removeItem(item.id)} className="icon-btn icon-btn-sm hover:!border-danger hover:!text-danger" aria-label={`Remove ${item.name}`}>
                    <X size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-5 text-center text-[0.82rem] text-ink-3">
            No images yet. Add a few photos to see how much space you can save.
          </div>
        )}

        {results.length > 0 ? (
          <section aria-labelledby="compress-results" className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="compress-results" className="text-sm font-bold text-ink">
                  Results · {results.length} image{results.length === 1 ? "" : "s"}
                </h2>
                <p className="text-[0.75rem] text-ink-3">
                  {totalSaved > 0 ? `You saved ${formatBytes(totalSaved)} in total.` : "Compare the sizes below and download what you need."}
                </p>
              </div>
              <button type="button" onClick={downloadAll} disabled={zipping} className="btn btn-cosmic btn-sm" data-testid="compress-download-all">
                {zipping ? <Busy label="Zipping…" /> : <><FileArchive size={14} aria-hidden="true" /> Download all (ZIP)</>}
              </button>
            </div>
            <ul className="space-y-2" data-testid="compress-results-list">
              {results.map((result) => {
                const saved = result.originalSize - result.newSize;
                const percent = result.originalSize > 0 ? Math.round((saved / result.originalSize) * 100) : 0;
                return (
                  <li key={result.id} className="file-row flex-wrap sm:flex-nowrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={result.url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-line bg-white object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink" title={result.name}>
                        {result.name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.72rem] text-ink-3">
                        <span>{result.width} × {result.height} px</span>
                        <span className="font-mono">{result.formatLabel}</span>
                        <span>
                          {formatBytes(result.originalSize)} → <strong className="text-ink-2">{formatBytes(result.newSize)}</strong>
                        </span>
                        <span className={`badge ${saved > 0 ? "badge-success" : "badge-neutral"}`}>
                          {saved > 0 ? `−${percent}%` : saved < 0 ? `+${Math.abs(percent)}%` : "Same size"}
                        </span>
                      </p>
                    </div>
                    <button type="button" onClick={() => downloadBlob(result.blob, result.name)} className="btn btn-secondary btn-sm shrink-0">
                      <Download size={14} aria-hidden="true" /> Download
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
