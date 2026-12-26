"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileOutput, FileText, Loader2, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { destroyPdf, isPdfPasswordError, loadPdf, type PdfDocumentProxy } from "@/lib/pdfjs";
import { downloadBlob, errorMessage, isPdfFile, parsePageRanges, stripExtension } from "@/lib/utils";
import { downloadZip } from "@/lib/zip";

type OutputFormat = "jpg" | "png";

export function PdfToImages() {
  const [fileName, setFileName] = useState("");
  const [pdf, setPdf] = useState<PdfDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [format, setFormat] = useState<OutputFormat>("jpg");
  const [dpi, setDpi] = useState(150);
  const [range, setRange] = useState("");
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  const pdfRef = useRef<PdfDocumentProxy | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    pdfRef.current = pdf;
  }, [pdf]);

  useEffect(() => {
    return () => {
      void destroyPdf(pdfRef.current);
    };
  }, []);

  function reset() {
    void destroyPdf(pdfRef.current);
    pdfRef.current = null;
    setPdf(null);
    setFileName("");
    setRange("");
    setError(null);
    setSuccess(null);
    setPreviewInfo("");
  }

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      setError("Please choose a PDF file.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await loadPdf(bytes);
      await destroyPdf(pdfRef.current);
      pdfRef.current = doc;
      setPdf(doc);
      setFileName(file.name);
      setRange("");
    } catch (err) {
      if (isPdfPasswordError(err)) setError("This PDF is password-protected. Remove its password first, then convert it here.");
      else setError(errorMessage(err, "This PDF could not be opened."));
    } finally {
      setLoading(false);
    }
  }

  const parsedRange = pdf ? parsePageRanges(range, pdf.numPages) : null;
  const firstPage = parsedRange && !parsedRange.error ? parsedRange.pages[0] : null;

  // Preview the first selected page.
  useEffect(() => {
    if (!pdf || !firstPage) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      try {
        const page = await pdf.getPage(firstPage);
        if (cancelled) return;
        setPreviewLoading(true);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 640 / base.width });
        const canvas = previewRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        task = page.render({ canvas, viewport }) as unknown as { cancel: () => void; promise: Promise<void> };
        await task.promise;
        if (!cancelled) {
          const outW = Math.round((base.width * dpi) / 72);
          const outH = Math.round((base.height * dpi) / 72);
          setPreviewInfo(`Page ${firstPage} · exported size ${outW} × ${outH} px`);
        }
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") {
          setPreviewInfo("");
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // Ignore.
      }
    };
  }, [pdf, firstPage, dpi]);

  async function convert() {
    if (!pdf || !parsedRange) return;
    if (parsedRange.error) {
      setError(parsedRange.error);
      return;
    }
    const pages = parsedRange.pages;
    if (pages.length === 0) {
      setError("There are no pages to convert.");
      return;
    }
    setConverting(true);
    setError(null);
    setSuccess(null);
    try {
      const base = stripExtension(fileName) || "document";
      const ext = format === "jpg" ? "jpg" : "png";
      const mime = format === "jpg" ? "image/jpeg" : "image/png";
      const scale = dpi / 72;
      const files: Array<{ name: string; blob: Blob }> = [];
      for (let i = 0; i < pages.length; i += 1) {
        const pageNo = pages[i];
        setProgress(`Rendering page ${pageNo} (${i + 1} of ${pages.length})…`);
        const page = await pdf.getPage(pageNo);
        const baseViewport = page.getViewport({ scale: 1 });
        // Cap enormous outputs to 5000 px on the long edge to avoid browser canvas limits.
        const safeScale = Math.min(scale, 5000 / Math.max(baseViewport.width, baseViewport.height));
        const viewport = page.getViewport({ scale: safeScale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Your browser could not create a canvas for rendering.");
        if (format === "jpg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        await page.render({ canvas, viewport }).promise;
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error("A page could not be encoded as an image."))),
            mime,
            format === "jpg" ? 0.92 : undefined,
          );
        });
        files.push({ name: `${base}-page-${String(pageNo).padStart(3, "0")}.${ext}`, blob });
      }

      if (files.length === 1) {
        downloadBlob(files[0].blob, files[0].name);
        setSuccess(`Converted page ${pages[0]} to ${format.toUpperCase()} and started the download.`);
      } else {
        setProgress("Packing ZIP…");
        await downloadZip(files, `${base}-${format}.zip`);
        setSuccess(`Converted ${files.length} pages to ${format.toUpperCase()} and downloaded them as a ZIP.`);
      }
    } catch (err) {
      setError(errorMessage(err, "The PDF pages could not be converted."));
    } finally {
      setConverting(false);
      setProgress("");
    }
  }

  if (!pdf) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <FileOutput size={17} className="text-cosmic" aria-hidden="true" /> PDF to images
          </div>
          <span className="badge badge-neutral">JPG · PNG · ZIP</span>
        </div>
        <div className="workspace-body space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-16 text-sm text-ink-2" role="status">
              <Loader2 size={18} className="animate-spin text-cosmic" aria-hidden="true" /> Opening your PDF…
            </div>
          ) : (
            <FileDropzone
              accept="application/pdf,.pdf"
              onFiles={handleFiles}
              title="Drop a PDF here, or click to browse"
              hint="Render PDF pages as sharp JPG or PNG images at the resolution you choose. Download one page or all of them as a ZIP."
              icon={<FileText size={21} aria-hidden="true" />}
              testId="pdf-to-images-dropzone"
            />
          )}
          {error ? <Notice tone="error">{error}</Notice> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cosmic-soft text-cosmic-ink">
            <FileText size={16} aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-bold text-ink" title={fileName}>
            {fileName}
          </span>
          <span className="badge badge-neutral shrink-0">{pdf.numPages} pages</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden="true" /> Open another
          </button>
          <button
            type="button"
            onClick={convert}
            disabled={converting || !!parsedRange?.error}
            className="btn btn-cosmic btn-sm"
            data-testid="convert-pdf-images"
          >
            {converting ? <Busy label={progress || "Converting…"} /> : <><Download size={14} aria-hidden="true" /> Convert & download</>}
          </button>
        </div>
      </div>

      <div className="workspace-body grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="space-y-3.5">
          {error ? <Notice tone="error">{error}</Notice> : null}
          {success ? <Notice tone="success">{success}</Notice> : null}

          <div>
            <span className="label">Image format</span>
            <div className="segmented w-full" role="group" aria-label="Image format">
              {(["jpg", "png"] as OutputFormat[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFormat(value)}
                  className={`segmented-btn flex-1 ${format === value ? "segmented-btn-active" : ""}`}
                  aria-pressed={format === value}
                >
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="pdf-dpi" className="label">
              Resolution: {dpi} DPI
            </label>
            <select id="pdf-dpi" value={dpi} onChange={(event) => setDpi(Number(event.target.value))} className="select select-sm">
              <option value={72}>72 DPI — screen preview (smallest)</option>
              <option value={150}>150 DPI — crisp documents (recommended)</option>
              <option value={300}>300 DPI — print quality (largest)</option>
            </select>
          </div>

          <div>
            <label htmlFor="pdf-page-range" className="label">
              Pages to export
            </label>
            <input
              id="pdf-page-range"
              value={range}
              onChange={(event) => setRange(event.target.value)}
              placeholder={`All pages — or e.g. 1-3, 5`}
              className="input input-sm font-mono"
            />
            {parsedRange?.error ? (
              <p className="mt-1.5 text-xs font-medium text-danger">{parsedRange.error}</p>
            ) : (
              <p className="mt-1.5 text-[0.74rem] text-ink-3">
                {parsedRange?.pages.length ?? 0} of {pdf.numPages} pages selected. Leave blank for all.
              </p>
            )}
          </div>

          <button type="button" onClick={convert} disabled={converting || !!parsedRange?.error} className="btn btn-cosmic w-full">
            {converting ? <Busy label={progress || "Converting…"} /> : <><Download size={15} aria-hidden="true" /> Convert & download</>}
          </button>
          <p className="text-[0.76rem] leading-relaxed text-ink-3">
            One page downloads directly as an image. Two or more pages are packed into a ZIP. Rendering happens on your
            device with PDF.js.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-semibold text-ink-2">Preview</p>
            <p className="font-mono text-[0.68rem] text-ink-3">{previewInfo}</p>
          </div>
          <div className="relative flex min-h-[18rem] items-center justify-center overflow-hidden rounded-xl border border-line bg-surface p-2">
            <canvas
              ref={previewRef}
              className={`block h-auto max-h-[28rem] w-auto max-w-full rounded-sm shadow-[var(--shadow-md)] ${previewLoading ? "opacity-50" : ""}`}
              data-testid="pdf-to-images-preview"
            />
            {previewLoading ? (
              <Loader2 size={22} className="absolute animate-spin text-cosmic" aria-hidden="true" />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
