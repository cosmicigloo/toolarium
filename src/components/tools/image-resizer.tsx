"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileArchive, ImagePlus, Loader2, Scaling, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { IMAGE_PRESETS, fitWithin, scaleByPercent } from "@/lib/image-math";
import { canvasToBlob, decodeImageFile, drawToCanvas, type OutputMime } from "@/lib/image";
import { downloadBlob, errorMessage, formatBytes, getExtension, isImageFile, outputFilename } from "@/lib/utils";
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

type ResizeResult = {
  id: string;
  name: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalSize: number;
  newSize: number;
  formatLabel: string;
};

type FormatChoice = "original" | "jpeg" | "png" | "webp";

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

export function ImageResizer() {
  const [items, setItems] = useState<SourceItem[]>([]);
  const [results, setResults] = useState<ResizeResult[]>([]);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState("");
  const [mode, setMode] = useState<"dimensions" | "percent">("dimensions");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [percent, setPercent] = useState("100");
  const [preset, setPreset] = useState("custom");
  const [lockAspect, setLockAspect] = useState(true);
  const [format, setFormat] = useState<FormatChoice>("original");
  const [quality, setQuality] = useState(0.9);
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
      setItems((current) => {
        const next = [...current, ...added];
        if (current.length === 0 && !width && !height) {
          setWidth(String(added[0].width));
          setHeight(String(added[0].height));
        }
        return next;
      });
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
    setWidth("");
    setHeight("");
    setPercent("100");
    setPreset("custom");
    setError(null);
    setSuccess(null);
  }

  function changeWidth(value: string) {
    setWidth(value);
    setPreset("custom");
    if (lockAspect) {
      const w = Number(width);
      const h = Number(height);
      const nextW = Number(value);
      if (w > 0 && h > 0 && nextW > 0) setHeight(String(Math.max(1, Math.round((nextW * h) / w))));
    }
  }

  function changeHeight(value: string) {
    setHeight(value);
    setPreset("custom");
    if (lockAspect) {
      const w = Number(width);
      const h = Number(height);
      const nextH = Number(value);
      if (w > 0 && h > 0 && nextH > 0) setWidth(String(Math.max(1, Math.round((nextH * w) / h))));
    }
  }

  function applyPreset(value: string) {
    setPreset(value);
    const found = IMAGE_PRESETS.find((entry) => entry.id === value);
    if (found) {
      setMode("dimensions");
      setWidth(String(found.width));
      setHeight(String(found.height));
    }
  }

  async function resize() {
    if (items.length === 0) {
      setError("Add at least one image first.");
      return;
    }
    const targetW = Math.round(Number(width));
    const targetH = Math.round(Number(height));
    const pct = Number(percent);
    if (mode === "dimensions") {
      if (!Number.isFinite(targetW) || !Number.isFinite(targetH) || targetW < 1 || targetH < 1) {
        setError("Enter a width and height of at least 1 pixel.");
        return;
      }
      if (targetW > 12000 || targetH > 12000) {
        setError("Please keep dimensions at or below 12000 pixels.");
        return;
      }
    } else if (!Number.isFinite(pct) || pct < 1 || pct > 500) {
      setError("Percentage must be between 1 and 500.");
      return;
    }

    setWorking(true);
    setError(null);
    setSuccess(null);
    clearResults();
    const nextResults: ResizeResult[] = [];
    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setProgress(`Resizing ${i + 1} of ${items.length}…`);
        const decoded = await decodeImageFile(item.file);
        let outW: number;
        let outH: number;
        if (mode === "percent") {
          const scaled = scaleByPercent(decoded.width, decoded.height, pct);
          outW = scaled.width;
          outH = scaled.height;
        } else if (lockAspect) {
          const fitted = fitWithin(decoded.width, decoded.height, targetW, targetH);
          outW = fitted.width;
          outH = fitted.height;
        } else {
          outW = targetW;
          outH = targetH;
        }
        const mime = resolveMime(item.name, format);
        const canvas = drawToCanvas(decoded.canvas, decoded.width, decoded.height, outW, outH, mime);
        const blob = await canvasToBlob(canvas, mime, quality);
        nextResults.push({
          id: item.id,
          name: outputFilename(item.name, `${outW}x${outH}`, extensionFor(mime)),
          blob,
          url: URL.createObjectURL(blob),
          width: outW,
          height: outH,
          originalWidth: decoded.width,
          originalHeight: decoded.height,
          originalSize: item.size,
          newSize: blob.size,
          formatLabel: labelFor(mime),
        });
      }
      setResults(nextResults);
      setSuccess(`Resized ${nextResults.length} image${nextResults.length === 1 ? "" : "s"}. Download each file or grab the ZIP.`);
    } catch (err) {
      for (const result of nextResults) URL.revokeObjectURL(result.url);
      setError(errorMessage(err, "The images could not be resized."));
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
        "resized-images.zip",
      );
    } catch (err) {
      setError(errorMessage(err, "The ZIP could not be created."));
    } finally {
      setZipping(false);
    }
  }

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Scaling size={17} className="text-cosmic" aria-hidden="true" /> Resize images
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 ? (
            <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm" disabled={working}>
              Clear all
            </button>
          ) : null}
          <button type="button" onClick={resize} disabled={working || adding || items.length === 0} className="btn btn-cosmic btn-sm" data-testid="resize-button">
            {working ? <Busy label={progress || "Resizing…"} /> : <><Scaling size={14} aria-hidden="true" /> Resize</>}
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
          hint="Resize JPG, PNG, WebP and HEIC images by exact pixels, percentage or social-media preset — with an optional aspect lock."
          icon={adding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={21} aria-hidden="true" />}
          testId="resizer-dropzone"
        />

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {items.length > 0 ? (
          <>
            <div className="space-y-3.5 rounded-2xl border border-line bg-surface-2 p-3.5">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <span className="label">Resize by</span>
                  <div className="segmented" role="group" aria-label="Resize mode">
                    <button
                      type="button"
                      onClick={() => setMode("dimensions")}
                      className={`segmented-btn ${mode === "dimensions" ? "segmented-btn-active" : ""}`}
                      aria-pressed={mode === "dimensions"}
                    >
                      Exact dimensions
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("percent")}
                      className={`segmented-btn ${mode === "percent" ? "segmented-btn-active" : ""}`}
                      aria-pressed={mode === "percent"}
                    >
                      Percentage
                    </button>
                  </div>
                </div>
                <div className="min-w-[11rem] flex-1">
                  <label htmlFor="resize-preset" className="label">
                    Social preset
                  </label>
                  <select id="resize-preset" value={preset} onChange={(event) => applyPreset(event.target.value)} className="select select-sm">
                    <option value="custom">Custom size</option>
                    {IMAGE_PRESETS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label} — {entry.width} × {entry.height}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {mode === "dimensions" ? (
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div>
                    <label htmlFor="resize-width" className="label">
                      Width (px)
                    </label>
                    <input
                      id="resize-width"
                      type="number"
                      min={1}
                      max={12000}
                      value={width}
                      onChange={(event) => changeWidth(event.target.value)}
                      className="input input-sm font-mono"
                      inputMode="numeric"
                    />
                  </div>
                  <div>
                    <label htmlFor="resize-height" className="label">
                      Height (px)
                    </label>
                    <input
                      id="resize-height"
                      type="number"
                      min={1}
                      max={12000}
                      value={height}
                      onChange={(event) => changeHeight(event.target.value)}
                      className="input input-sm font-mono"
                      inputMode="numeric"
                    />
                  </div>
                  <label className="check-row h-9 pb-1">
                    <input type="checkbox" checked={lockAspect} onChange={(event) => setLockAspect(event.target.checked)} className="checkbox" />
                    Lock aspect
                  </label>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label htmlFor="resize-percent" className="label">
                      Scale (%)
                    </label>
                    <input
                      id="resize-percent"
                      type="number"
                      min={1}
                      max={500}
                      value={percent}
                      onChange={(event) => setPercent(event.target.value)}
                      className="input input-sm font-mono"
                      inputMode="numeric"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pb-0.5 sm:col-span-2">
                    {[25, 50, 75, 150, 200].map((value) => (
                      <button key={value} type="button" onClick={() => setPercent(String(value))} className={`chip ${percent === String(value) ? "chip-active" : ""}`}>
                        {value}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="resize-format" className="label">
                    Output format
                  </label>
                  <select id="resize-format" value={format} onChange={(event) => setFormat(event.target.value as FormatChoice)} className="select select-sm">
                    <option value="original">Keep original format (HEIC → JPG)</option>
                    <option value="jpeg">JPG</option>
                    <option value="png">PNG</option>
                    <option value="webp">WebP</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="resize-quality" className="label">
                    Quality: {Math.round(quality * 100)}%
                  </label>
                  <input
                    id="resize-quality"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={quality}
                    onChange={(event) => setQuality(Number(event.target.value))}
                    className="range"
                    disabled={format === "png"}
                  />
                </div>
              </div>
              <p className="text-[0.75rem] leading-relaxed text-ink-3">
                {mode === "percent"
                  ? "Every image is scaled by the same percentage."
                  : lockAspect
                    ? "With aspect lock on, each image is fitted inside the width × height box without stretching."
                    : "With aspect lock off, every image is stretched to the exact width × height."}
              </p>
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
            No images yet. Add photos and choose a size or preset.
          </div>
        )}

        {results.length > 0 ? (
          <section aria-labelledby="resize-results" className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="resize-results" className="text-sm font-bold text-ink">
                  Resized images · {results.length}
                </h2>
                <p className="text-[0.75rem] text-ink-3">Saved as new files — your originals are untouched.</p>
              </div>
              <button type="button" onClick={downloadAll} disabled={zipping} className="btn btn-cosmic btn-sm" data-testid="resize-download-all">
                {zipping ? <Busy label="Zipping…" /> : <><FileArchive size={14} aria-hidden="true" /> Download all (ZIP)</>}
              </button>
            </div>
            <ul className="space-y-2" data-testid="resize-results-list">
              {results.map((result) => (
                <li key={result.id} className="file-row flex-wrap sm:flex-nowrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={result.url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-line bg-white object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink" title={result.name}>
                      {result.name}
                    </p>
                    <p className="text-[0.72rem] text-ink-3">
                      {result.originalWidth} × {result.originalHeight} → <strong className="text-ink-2">{result.width} × {result.height}</strong> px ·{" "}
                      {result.formatLabel} · {formatBytes(result.newSize)}
                    </p>
                  </div>
                  <button type="button" onClick={() => downloadBlob(result.blob, result.name)} className="btn btn-secondary btn-sm shrink-0">
                    <Download size={14} aria-hidden="true" /> Download
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
