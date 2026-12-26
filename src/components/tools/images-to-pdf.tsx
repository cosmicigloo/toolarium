"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, FileImage, Images, Loader2, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { canvasToBlob, decodeImageFile, drawToCanvas } from "@/lib/image";
import { pdfBlob, savePdfBytes, PDFDocument } from "@/lib/pdf-lib";
import { downloadBlob, errorMessage, formatBytes, isImageFile, outputFilename } from "@/lib/utils";

type ImageItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  objectUrl: boolean;
};

const PAGE_SIZES: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

function makeId(): string {
  return `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ImagesToPdf() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState("");
  const [pageSize, setPageSize] = useState<"a4" | "letter" | "fit">("a4");
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [marginMm, setMarginMm] = useState(10);
  const [quality, setQuality] = useState(0.86);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.objectUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  async function handleFiles(files: File[]) {
    setAdding(true);
    setError(null);
    setSuccess(null);
    const added: ImageItem[] = [];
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
          previewUrl: decoded.wasHeic ? decoded.canvas.toDataURL("image/jpeg", 0.65) : URL.createObjectURL(file),
          objectUrl: !decoded.wasHeic,
        });
      } catch (err) {
        problems.push(`“${file.name}”: ${errorMessage(err, "could not be decoded.")}`);
      }
    }
    if (added.length > 0) setItems((current) => [...current, ...added]);
    if (problems.length > 0) setError(problems.join(" "));
    setAdding(false);
  }

  function move(index: number, direction: -1 | 1) {
    setItems((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setSuccess(null);
  }

  function remove(id: string) {
    setItems((current) => {
      const target = current.find((item) => item.id === id);
      if (target?.objectUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
    setSuccess(null);
  }

  function clearAll() {
    for (const item of items) {
      if (item.objectUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setItems([]);
    setError(null);
    setSuccess(null);
  }

  async function createPdf() {
    if (items.length === 0) {
      setError("Add at least one image first.");
      return;
    }
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const pdf = await PDFDocument.create();
      const margin = Math.max(0, marginMm) * (72 / 25.4);
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setProgress(`Adding image ${i + 1} of ${items.length}…`);
        const decoded = await decodeImageFile(item.file);
        // Cap huge photos to keep the PDF manageable while staying crisp.
        const maxDim = 3000;
        const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
        const targetW = Math.max(1, Math.round(decoded.width * scale));
        const targetH = Math.max(1, Math.round(decoded.height * scale));
        const canvas = drawToCanvas(decoded.canvas, decoded.width, decoded.height, targetW, targetH, "image/jpeg");
        const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
        const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
        const embedded = await pdf.embedJpg(jpegBytes);

        let pageWidth: number;
        let pageHeight: number;
        if (pageSize === "fit") {
          pageWidth = targetW * 0.75;
          pageHeight = targetH * 0.75;
        } else {
          const [shortSide, longSide] = PAGE_SIZES[pageSize];
          const landscape =
            orientation === "landscape" || (orientation === "auto" && targetW > targetH);
          pageWidth = landscape ? longSide : shortSide;
          pageHeight = landscape ? shortSide : longSide;
        }
        const page = pdf.addPage([pageWidth, pageHeight]);
        const availableW = Math.max(1, pageWidth - margin * 2);
        const availableH = Math.max(1, pageHeight - margin * 2);
        const fitScale = Math.min(availableW / embedded.width, availableH / embedded.height);
        const drawW = embedded.width * fitScale;
        const drawH = embedded.height * fitScale;
        page.drawImage(embedded, {
          x: (pageWidth - drawW) / 2,
          y: (pageHeight - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }
      setProgress("Saving PDF…");
      const bytes = await savePdfBytes(pdf);
      downloadBlob(pdfBlob(bytes), outputFilename(items[0].name, "images", "pdf"));
      setSuccess(`Created a PDF with ${items.length} page${items.length === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(errorMessage(err, "The PDF could not be created."));
    } finally {
      setCreating(false);
      setProgress("");
    }
  }

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Images size={17} className="text-cosmic" aria-hidden="true" /> Images to PDF
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 ? (
            <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm" disabled={creating}>
              Clear all
            </button>
          ) : null}
          <button type="button" onClick={createPdf} disabled={creating || adding || items.length === 0} className="btn btn-cosmic btn-sm" data-testid="create-pdf-button">
            {creating ? <Busy label={progress || "Creating…"} /> : <><Download size={14} aria-hidden="true" /> Create PDF</>}
          </button>
        </div>
      </div>

      <div className="workspace-body space-y-4">
        <FileDropzone
          accept="image/*,.heic,.heif"
          multiple
          onFiles={handleFiles}
          disabled={adding || creating}
          compact={items.length > 0}
          title={adding ? "Reading images…" : items.length > 0 ? "Add more images" : "Drop images here, or click to browse"}
          hint="JPG, PNG, WebP and HEIC images are supported. Each image becomes one PDF page in the order shown below."
          icon={adding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <FileImage size={21} aria-hidden="true" />}
          testId="images-to-pdf-dropzone"
        />

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {items.length > 0 ? (
          <>
            <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="pdf-page-size" className="label">
                  Page size
                </label>
                <select
                  id="pdf-page-size"
                  value={pageSize}
                  onChange={(event) => setPageSize(event.target.value as "a4" | "letter" | "fit")}
                  className="select select-sm"
                >
                  <option value="a4">A4 (210 × 297 mm)</option>
                  <option value="letter">US Letter (8.5 × 11 in)</option>
                  <option value="fit">Fit page to image</option>
                </select>
              </div>
              <div>
                <label htmlFor="pdf-orientation" className="label">
                  Orientation
                </label>
                <select
                  id="pdf-orientation"
                  value={orientation}
                  onChange={(event) => setOrientation(event.target.value as "auto" | "portrait" | "landscape")}
                  className="select select-sm"
                  disabled={pageSize === "fit"}
                >
                  <option value="auto">Auto (match each image)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
              <div>
                <label htmlFor="pdf-margin" className="label">
                  Margin: {marginMm} mm {pageSize === "fit" ? "(used on fitted pages too)" : ""}
                </label>
                <input
                  id="pdf-margin"
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={marginMm}
                  onChange={(event) => setMarginMm(Number(event.target.value))}
                  className="range"
                />
              </div>
              <div>
                <label htmlFor="pdf-quality" className="label">
                  Image quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="pdf-quality"
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.02}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="range"
                />
              </div>
            </div>

            <ul className="space-y-2" data-testid="images-to-pdf-list">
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
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="icon-btn icon-btn-sm" aria-label={`Move ${item.name} up`}>
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1} className="icon-btn icon-btn-sm" aria-label={`Move ${item.name} down`}>
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => remove(item.id)} className="icon-btn icon-btn-sm hover:!border-danger hover:!text-danger" aria-label={`Remove ${item.name}`}>
                    <X size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex justify-end">
              <button type="button" onClick={createPdf} disabled={creating} className="btn btn-cosmic">
                {creating ? <Busy label={progress || "Creating…"} /> : <><Download size={15} aria-hidden="true" /> Create PDF</>}
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-5 text-center text-[0.82rem] text-ink-3">
            No images yet. Add photos or scans to build your PDF.
          </div>
        )}
      </div>
    </div>
  );
}
