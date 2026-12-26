"use client";

import { useEffect, useRef, useState } from "react";
import {
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  Loader2,
  RotateCw,
  X,
} from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Notice } from "@/components/tools/ui";
import {
  centeredCrop,
  moveCropRect,
  normalizeCropRect,
  resizeCropRect,
  type CropHandle,
  type CropRect,
} from "@/lib/image-math";
import { canvasToBlob, cropCanvas, decodeImageFile, orientCanvas, type OutputMime } from "@/lib/image";
import { clamp, downloadBlob, errorMessage, formatBytes, isImageFile, outputFilename } from "@/lib/utils";

type Source = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  fileName: string;
  originalBytes: number;
};

type Interaction =
  | { mode: "move"; startX: number; startY: number; startCrop: CropRect }
  | { mode: "resize"; handle: CropHandle; startX: number; startY: number; startCrop: CropRect };

type InteractionStart = { mode: "move" } | { mode: "resize"; handle: CropHandle };

type CropResult = { url: string; blob: Blob; width: number; height: number; bytes: number };

const ASPECTS: Array<{ id: string; label: string; value?: number }> = [
  { id: "free", label: "Free" },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
  { id: "3:2", label: "3:2", value: 3 / 2 },
  { id: "9:16", label: "9:16", value: 9 / 16 },
  { id: "4:5", label: "4:5", value: 4 / 5 },
];

const FORMATS: Array<{ mime: OutputMime; label: string; ext: string }> = [
  { mime: "image/png", label: "PNG", ext: "png" },
  { mime: "image/jpeg", label: "JPG", ext: "jpg" },
  { mime: "image/webp", label: "WebP", ext: "webp" },
];

const HANDLES: CropHandle[] = ["nw", "ne", "sw", "se"];

export function ImageCropper() {
  const [source, setSource] = useState<Source | null>(null);
  const [oriented, setOriented] = useState<HTMLCanvasElement | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 0, height: 0 });
  const [aspectId, setAspectId] = useState("free");
  const [format, setFormat] = useState<OutputMime>("image/png");
  const [quality, setQuality] = useState(0.92);
  const [result, setResult] = useState<CropResult | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interaction, setInteraction] = useState<Interaction | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultRef = useRef<CropResult | null>(null);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
    };
  }, []);

  // Paint the oriented image into the display canvas.
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas || !oriented) return;
    canvas.width = oriented.width;
    canvas.height = oriented.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(oriented, 0, 0);
  }, [oriented]);

  const aspectValue = ASPECTS.find((entry) => entry.id === aspectId)?.value;

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isImageFile(file)) {
      setError("Please choose an image file.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const decoded = await decodeImageFile(file);
      const nextSource: Source = {
        canvas: decoded.canvas,
        width: decoded.width,
        height: decoded.height,
        fileName: decoded.fileName,
        originalBytes: decoded.originalBytes,
      };
      setSource(nextSource);
      setOriented(decoded.canvas);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setAspectId("free");
      setCrop({ x: 0, y: 0, width: decoded.width, height: decoded.height });
      setResult((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return null;
      });
    } catch (err) {
      setError(errorMessage(err, "This image could not be opened."));
    } finally {
      setLoading(false);
    }
  }

  function resetImage() {
    setSource(null);
    setOriented(null);
    setInteraction(null);
    setError(null);
    setResult((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return null;
    });
  }

  function applyOrientation(nextRotation: number, nextFlipH: boolean, nextFlipV: boolean) {
    if (!source) return;
    const next = orientCanvas(source.canvas, nextRotation, nextFlipH, nextFlipV);
    setRotation(nextRotation);
    setFlipH(nextFlipH);
    setFlipV(nextFlipV);
    setOriented(next);
    setCrop(centeredCrop(next.width, next.height, aspectValue));
  }

  function handleAspect(id: string) {
    setAspectId(id);
    const value = ASPECTS.find((entry) => entry.id === id)?.value;
    if (oriented) setCrop(centeredCrop(oriented.width, oriented.height, value));
  }

  function startInteraction(event: React.PointerEvent, next: InteractionStart) {
    if (!oriented) return;
    event.preventDefault();
    event.stopPropagation();
    wrapperRef.current?.setPointerCapture(event.pointerId);
    setInteraction({ ...next, startX: event.clientX, startY: event.clientY, startCrop: crop } as Interaction);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!interaction || !oriented) return;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const dx = ((event.clientX - interaction.startX) / rect.width) * oriented.width;
    const dy = ((event.clientY - interaction.startY) / rect.height) * oriented.height;
    if (interaction.mode === "move") {
      setCrop(moveCropRect(interaction.startCrop, dx, dy, oriented.width, oriented.height));
    } else {
      setCrop(
        resizeCropRect(
          interaction.startCrop,
          interaction.handle,
          dx,
          dy,
          { width: oriented.width, height: oriented.height },
          aspectValue,
          16,
        ),
      );
    }
  }

  function endInteraction(event: React.PointerEvent<HTMLDivElement>) {
    if (!interaction) return;
    try {
      wrapperRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore.
    }
    setInteraction(null);
  }

  function updateCropField(field: "x" | "y" | "width" | "height", raw: string) {
    if (!oriented) return;
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    let next: CropRect = { ...crop, [field]: Math.max(0, Math.round(value)) };

    if (aspectValue) {
      if (field === "width") next.height = Math.max(1, Math.round(next.width / aspectValue));
      if (field === "height") next.width = Math.max(1, Math.round(next.height * aspectValue));
      // Fit inside the image bounds while preserving the ratio.
      let w = Math.min(oriented.width, Math.max(1, next.width));
      let h = Math.min(oriented.height, Math.max(1, next.height));
      if (w / h > aspectValue) w = h * aspectValue;
      else h = w / aspectValue;
      next.width = Math.max(1, Math.round(w));
      next.height = Math.max(1, Math.round(h));
    } else {
      next.width = Math.min(oriented.width, Math.max(1, next.width));
      next.height = Math.min(oriented.height, Math.max(1, next.height));
    }
    next.x = clamp(next.x, 0, Math.max(0, oriented.width - next.width));
    next.y = clamp(next.y, 0, Math.max(0, oriented.height - next.height));
    next = normalizeCropRect(next, oriented.width, oriented.height, 1);
    setCrop(next);
  }

  // Live cropped preview (debounced).
  useEffect(() => {
    if (!oriented || crop.width < 1 || crop.height < 1) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPreviewBusy(true);
      try {
        const canvas = cropCanvas(oriented, crop, format === "image/jpeg" ? "#ffffff" : undefined);
        const blob = await canvasToBlob(canvas, format, quality);
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        setResult((previous) => {
          if (previous) URL.revokeObjectURL(previous.url);
          return { url, blob, width: canvas.width, height: canvas.height, bytes: blob.size };
        });
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "The cropped preview could not be created."));
      } finally {
        if (!cancelled) setPreviewBusy(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [oriented, crop, format, quality]);

  if (!source || !oriented) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Crop size={17} className="text-cosmic" aria-hidden="true" /> Crop an image
          </div>
          <span className="badge badge-neutral">Drag · Rotate · Export</span>
        </div>
        <div className="workspace-body space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-16 text-sm text-ink-2" role="status">
              <Loader2 size={18} className="animate-spin text-cosmic" aria-hidden="true" /> Opening your image…
            </div>
          ) : (
            <FileDropzone
              accept="image/*,.heic,.heif"
              onFiles={handleFiles}
              title="Drop an image here, or click to browse"
              hint="Drag the crop frame or its corner handles, lock an aspect ratio, rotate or flip, then export PNG, JPG or WebP. Everything happens on your device."
              icon={<ImagePlus size={21} aria-hidden="true" />}
              testId="cropper-dropzone"
            />
          )}
          {error ? <Notice tone="error">{error}</Notice> : null}
        </div>
      </div>
    );
  }

  const W = oriented.width;
  const H = oriented.height;
  const cropLeft = (crop.x / W) * 100;
  const cropTop = (crop.y / H) * 100;
  const cropWidth = (crop.width / W) * 100;
  const cropHeight = (crop.height / H) * 100;
  const formatInfo = FORMATS.find((entry) => entry.mime === format) ?? FORMATS[0];

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cosmic-soft text-cosmic-ink">
            <Crop size={16} aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-bold text-ink" title={source.fileName}>
            {source.fileName}
          </span>
          <span className="badge badge-neutral hidden shrink-0 sm:inline-flex">
            {W} × {H} px
          </span>
        </div>
        <button type="button" onClick={resetImage} className="btn btn-ghost btn-sm">
          <X size={14} aria-hidden="true" /> Change image
        </button>
      </div>

      <div className="workspace-body">
        {error ? (
          <div className="mb-3">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          {/* Canvas + crop overlay */}
          <div className="rounded-2xl border border-line bg-surface-2 p-3 sm:p-5">
            <div className="mx-auto p-2" style={{ width: `min(100%, calc(56vh * ${W / H}))` }}>
              <div
                ref={wrapperRef}
                className="relative w-full select-none"
                style={{ aspectRatio: `${W} / ${H}`, touchAction: "none" }}
                onPointerMove={onPointerMove}
                onPointerUp={endInteraction}
                onPointerCancel={endInteraction}
                data-testid="crop-stage"
              >
                <canvas ref={displayCanvasRef} className="block h-full w-full rounded-lg bg-white shadow-[var(--shadow-md)]" data-testid="crop-canvas" />

                {/* Dimmed masks outside the crop rect */}
                <div className="pointer-events-none absolute left-0 right-0 top-0 bg-[rgba(8,10,18,0.56)]" style={{ height: `${cropTop}%` }} />
                <div
                  className="pointer-events-none absolute bottom-0 left-0 right-0 bg-[rgba(8,10,18,0.56)]"
                  style={{ top: `${cropTop + cropHeight}%` }}
                />
                <div
                  className="pointer-events-none absolute left-0 bg-[rgba(8,10,18,0.56)]"
                  style={{ top: `${cropTop}%`, height: `${cropHeight}%`, width: `${cropLeft}%` }}
                />
                <div
                  className="pointer-events-none absolute right-0 bg-[rgba(8,10,18,0.56)]"
                  style={{ top: `${cropTop}%`, height: `${cropHeight}%`, left: `${cropLeft + cropWidth}%` }}
                />

                {/* Crop box */}
                <div
                  className={`crop-grid absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)] ${
                    interaction ? "cursor-grabbing" : "cursor-grab"
                  }`}
                  style={{ left: `${cropLeft}%`, top: `${cropTop}%`, width: `${cropWidth}%`, height: `${cropHeight}%`, touchAction: "none" }}
                  onPointerDown={(event) => {
                    if ((event.target as HTMLElement).dataset.handle) return;
                    startInteraction(event, { mode: "move" });
                  }}
                  data-testid="crop-box"
                >
                  {HANDLES.map((handle) => {
                    const positions: Record<CropHandle, string> = {
                      nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
                      ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
                      sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
                      se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
                    };
                    return (
                      <div
                        key={handle}
                        data-handle={handle}
                        role="presentation"
                        className={`absolute h-6 w-6 rounded-lg border-[3px] border-cosmic bg-white shadow-[0_2px_8px_rgba(0,0,0,0.3)] ${positions[handle]}`}
                        style={{ touchAction: "none" }}
                        onPointerDown={(event) => startInteraction(event, { mode: "resize", handle })}
                      >
                        <span className="sr-only">Resize crop from {handle} corner</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-[0.78rem] text-ink-3">
              Drag inside the frame to move it, or drag a corner to resize. Crop area:{" "}
              <span className="font-mono font-semibold text-ink-2">
                {crop.width} × {crop.height}
              </span>{" "}
              px
            </p>
          </div>

          {/* Controls */}
          <div className="space-y-3.5">
            <div className="rounded-2xl border border-line bg-surface p-3.5">
              <span className="label">Aspect ratio</span>
              <div className="flex flex-wrap gap-1.5">
                {ASPECTS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleAspect(entry.id)}
                    className={`chip !px-2.5 !py-1.5 !text-[0.76rem] ${aspectId === entry.id ? "chip-active" : ""}`}
                    aria-pressed={aspectId === entry.id}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-1.5">
                <button type="button" onClick={() => applyOrientation((rotation + 90) % 360, flipH, flipV)} className="btn btn-secondary btn-sm">
                  <RotateCw size={14} aria-hidden="true" /> Rotate
                </button>
                <button
                  type="button"
                  onClick={() => applyOrientation(rotation, !flipH, flipV)}
                  className={`btn btn-sm ${flipH ? "btn-cosmic" : "btn-secondary"}`}
                  aria-pressed={flipH}
                >
                  <FlipHorizontal size={14} aria-hidden="true" /> Flip
                </button>
                <button
                  type="button"
                  onClick={() => applyOrientation(rotation, flipH, !flipV)}
                  className={`btn btn-sm ${flipV ? "btn-cosmic" : "btn-secondary"}`}
                  aria-pressed={flipV}
                >
                  <FlipVertical size={14} aria-hidden="true" /> Flip
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                {(
                  [
                    { field: "x", label: "Left (X)", max: W - 1 },
                    { field: "y", label: "Top (Y)", max: H - 1 },
                    { field: "width", label: "Width", max: W },
                    { field: "height", label: "Height", max: H },
                  ] as Array<{ field: "x" | "y" | "width" | "height"; label: string; max: number }>
                ).map((entry) => (
                  <div key={entry.field}>
                    <label htmlFor={`crop-${entry.field}`} className="label">
                      {entry.label}
                    </label>
                    <input
                      id={`crop-${entry.field}`}
                      type="number"
                      min={entry.field === "x" || entry.field === "y" ? 0 : 1}
                      max={entry.max}
                      value={crop[entry.field]}
                      onChange={(event) => updateCropField(entry.field, event.target.value)}
                      className="input input-sm font-mono"
                      inputMode="numeric"
                      data-testid={`crop-${entry.field}`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-3.5">
              <span className="label">Export format</span>
              <div className="segmented w-full" role="group" aria-label="Export format">
                {FORMATS.map((entry) => (
                  <button
                    key={entry.mime}
                    type="button"
                    onClick={() => setFormat(entry.mime)}
                    className={`segmented-btn flex-1 ${format === entry.mime ? "segmented-btn-active" : ""}`}
                    aria-pressed={format === entry.mime}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <label htmlFor="crop-quality" className="label">
                  Quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="crop-quality"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="range"
                  disabled={format === "image/png"}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-3.5" data-testid="crop-result">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">Cropped result</p>
                {previewBusy ? <Loader2 size={14} className="animate-spin text-cosmic" aria-hidden="true" /> : null}
              </div>
              <div className="checker-bg mt-2.5 flex min-h-28 items-center justify-center overflow-hidden rounded-xl border border-line p-2">
                {result ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.url} alt="Cropped preview" className="max-h-40 w-auto max-w-full rounded-md object-contain shadow-[var(--shadow-sm)]" />
                ) : (
                  <span className="text-xs text-ink-3">Preparing preview…</span>
                )}
              </div>
              {result ? (
                <p className="mt-2 text-center text-[0.76rem] text-ink-2">
                  {result.width} × {result.height} px · {formatInfo.label} · {formatBytes(result.bytes)}
                </p>
              ) : null}
              <button
                type="button"
                disabled={!result}
                onClick={() => {
                  if (result) downloadBlob(result.blob, outputFilename(source.fileName, "cropped", formatInfo.ext));
                }}
                className="btn btn-cosmic mt-3 w-full"
                data-testid="crop-download"
              >
                <Download size={15} aria-hidden="true" /> Download cropped {formatInfo.label}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
