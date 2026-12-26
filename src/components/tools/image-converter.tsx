"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileArchive, ImagePlus, Loader2, RefreshCw, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { canvasToBlob, decodeImageFile, drawToCanvas, type OutputMime } from "@/lib/image";
import { downloadBlob, errorMessage, formatBytes, isImageFile, outputFilename } from "@/lib/utils";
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

type ConvertResult = {
  id: string;
  name: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  originalSize: number;
  newSize: number;
};

function makeId(): string {
  return `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const TARGETS: Array<{ mime: OutputMime; label: string; ext: string; description: string }> = [
  { mime: "image/jpeg", label: "JPG", ext: "jpg", description: "Smallest files, universal support" },
  { mime: "image/png", label: "PNG", ext: "png", description: "Lossless with transparency" },
  { mime: "image/webp", label: "WebP", ext: "webp", description: "Modern, small and sharp" },
];

export function ImageConverter() {
  const [items, setItems] = useState<SourceItem[]>([]);
  const [results, setResults] = useState<ConvertResult[]>([]);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState("");
  const [target, setTarget] = useState<OutputMime>("image/jpeg");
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
      setItems((current) => [...current, ...added]);
      clearResults();
    }
    if (problems.length > 0) setError(problems.join(" "));
    setAdding(false);
  }

  function removeItem(id: string) {
    setItems((current) => {
      const targetItem = current.find((item) => item.id === id);
      if (targetItem?.objectUrl) URL.revokeObjectURL(targetItem.previewUrl);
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

  async function convert() {
    if (items.length === 0) {
      setError("Add at least one image first.");
      return;
    }
    const config = TARGETS.find((entry) => entry.mime === target);
    if (!config) return;
    setWorking(true);
    setError(null);
    setSuccess(null);
    clearResults();
    const nextResults: ConvertResult[] = [];
    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setProgress(`Converting ${i + 1} of ${items.length}…`);
        const decoded = await decodeImageFile(item.file);
        const canvas = drawToCanvas(decoded.canvas, decoded.width, decoded.height, decoded.width, decoded.height, target);
        const blob = await canvasToBlob(canvas, target, quality);
        nextResults.push({
          id: item.id,
          name: outputFilename(item.name, "", config.ext),
          blob,
          url: URL.createObjectURL(blob),
          width: decoded.width,
          height: decoded.height,
          originalSize: item.size,
          newSize: blob.size,
        });
      }
      setResults(nextResults);
      setSuccess(`Converted ${nextResults.length} image${nextResults.length === 1 ? "" : "s"} to ${config.label}.`);
    } catch (err) {
      for (const result of nextResults) URL.revokeObjectURL(result.url);
      setError(errorMessage(err, "The images could not be converted."));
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
        `converted-to-${target === "image/jpeg" ? "jpg" : target === "image/png" ? "png" : "webp"}.zip`,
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
          <RefreshCw size={17} className="text-cosmic" aria-hidden="true" /> Convert images
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 ? (
            <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm" disabled={working}>
              Clear all
            </button>
          ) : null}
          <button type="button" onClick={convert} disabled={working || adding || items.length === 0} className="btn btn-cosmic btn-sm" data-testid="convert-images-button">
            {working ? <Busy label={progress || "Converting…"} /> : <><RefreshCw size={14} aria-hidden="true" /> Convert</>}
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
          hint="Convert JPG, PNG, WebP, GIF, BMP, AVIF and HEIC/HEIF photos to JPG, PNG or WebP. HEIC files are decoded right in your browser."
          icon={adding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={21} aria-hidden="true" />}
          testId="converter-dropzone"
        />

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {items.length > 0 ? (
          <>
            <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3.5 sm:grid-cols-2">
              <div>
                <span className="label">Convert to</span>
                <div className="segmented w-full" role="group" aria-label="Target format">
                  {TARGETS.map((entry) => (
                    <button
                      key={entry.mime}
                      type="button"
                      onClick={() => setTarget(entry.mime)}
                      className={`segmented-btn flex-1 ${target === entry.mime ? "segmented-btn-active" : ""}`}
                      aria-pressed={target === entry.mime}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[0.74rem] text-ink-3">
                  {TARGETS.find((entry) => entry.mime === target)?.description}
                </p>
              </div>
              <div>
                <label htmlFor="converter-quality" className="label">
                  Quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="converter-quality"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="range"
                  disabled={target === "image/png"}
                />
                <p className="mt-0.5 text-[0.72rem] text-ink-3">
                  {target === "image/png"
                    ? "PNG is lossless — quality doesn’t apply."
                    : target === "image/jpeg"
                      ? "Transparent areas become white in JPG files."
                      : "Transparency is preserved in WebP."}
                </p>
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
            No images yet. iPhone HEIC photos are welcome here.
          </div>
        )}

        {results.length > 0 ? (
          <section aria-labelledby="convert-results" className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="convert-results" className="text-sm font-bold text-ink">
                  Converted images · {results.length}
                </h2>
                <p className="text-[0.75rem] text-ink-3">Download files individually or grab everything in one ZIP.</p>
              </div>
              <button type="button" onClick={downloadAll} disabled={zipping} className="btn btn-cosmic btn-sm" data-testid="converter-download-all">
                {zipping ? <Busy label="Zipping…" /> : <><FileArchive size={14} aria-hidden="true" /> Download all (ZIP)</>}
              </button>
            </div>
            <ul className="space-y-2" data-testid="converter-results-list">
              {results.map((result) => (
                <li key={result.id} className="file-row flex-wrap sm:flex-nowrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={result.url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-line bg-white object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink" title={result.name}>
                      {result.name}
                    </p>
                    <p className="text-[0.72rem] text-ink-3">
                      {result.width} × {result.height} px · {formatBytes(result.newSize)}
                      {result.originalSize > 0 ? ` (was ${formatBytes(result.originalSize)})` : ""}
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
