"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Download,
  FileArchive,
  FileText,
  Loader2,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { destroyPdf, isPdfPasswordError, loadPdf, type PdfDocumentProxy } from "@/lib/pdfjs";
import { degrees, loadPdfLib, pdfBlob, savePdfBytes, PDFDocument } from "@/lib/pdf-lib";
import { downloadBlob, errorMessage, isPdfFile, outputFilename, stripExtension } from "@/lib/utils";
import { downloadZip } from "@/lib/zip";

type OrgPage = {
  id: string;
  index: number;
  rotation: number;
  selected: boolean;
};

function OrgThumb({ pdf, pageIndex, rotation }: { pdf: PdfDocumentProxy; pageIndex: number; rotation: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const node = wrapRef.current;
    if (!node || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageIndex + 1);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1, rotation });
        const viewport = page.getViewport({ scale: 320 / base.width, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        task = page.render({ canvas, viewport }) as unknown as { cancel: () => void; promise: Promise<void> };
        await task.promise;
      } catch {
        // Ignore cancelled/failed thumbnails.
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
  }, [pdf, pageIndex, rotation, visible]);

  return (
    <div ref={wrapRef} className="thumb-frame flex aspect-[3/4] w-full items-center justify-center bg-white p-1.5">
      <canvas ref={canvasRef} className="block max-h-full max-w-full object-contain" />
    </div>
  );
}

function makeId(index: number): string {
  return `p-${index}-${Date.now().toString(36)}`;
}

export function OrganizePdf() {
  const [fileName, setFileName] = useState("");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pdf, setPdf] = useState<PdfDocumentProxy | null>(null);
  const [pages, setPages] = useState<OrgPage[]>([]);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const pdfRef = useRef<PdfDocumentProxy | null>(null);

  useEffect(() => {
    pdfRef.current = pdf;
  }, [pdf]);

  useEffect(() => {
    return () => {
      void destroyPdf(pdfRef.current);
    };
  }, []);

  const reset = useCallback(() => {
    void destroyPdf(pdfRef.current);
    pdfRef.current = null;
    setPdf(null);
    setBytes(null);
    setFileName("");
    setPages([]);
    setError(null);
    setSuccess(null);
    setWorking(null);
  }, []);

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
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await loadPdf(data);
      await destroyPdf(pdfRef.current);
      pdfRef.current = doc;
      setPdf(doc);
      setBytes(data);
      setFileName(file.name);
      setPages(
        Array.from({ length: doc.numPages }, (_, index) => ({
          id: makeId(index),
          index,
          rotation: 0,
          selected: false,
        })),
      );
    } catch (err) {
      if (isPdfPasswordError(err)) {
        setError("This PDF is password-protected. Remove its password first, then organize it here.");
      } else {
        setError(errorMessage(err, "This PDF could not be opened."));
      }
    } finally {
      setLoading(false);
    }
  }

  function movePage(index: number, direction: -1 | 1) {
    setPages((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setSuccess(null);
  }

  function rotatePage(id: string, delta = 90) {
    setPages((current) => current.map((page) => (page.id === id ? { ...page, rotation: (page.rotation + delta) % 360 } : page)));
    setSuccess(null);
  }

  function removePage(id: string) {
    setPages((current) => current.filter((page) => page.id !== id));
    setSuccess(null);
  }

  function toggleSelected(id: string) {
    setPages((current) => current.map((page) => (page.id === id ? { ...page, selected: !page.selected } : page)));
  }

  function selectAll(selected: boolean) {
    setPages((current) => current.map((page) => ({ ...page, selected })));
  }

  function resetOrder() {
    setPages((current) => [...current].sort((a, b) => a.index - b.index).map((page) => ({ ...page, rotation: 0 })));
    setSuccess(null);
  }

  async function buildPdf(selectedPages: OrgPage[], target: PDFDocument, source: PDFDocument): Promise<void> {
    if (selectedPages.length === 0) throw new Error("There are no pages to export.");
    const copied = await target.copyPages(
      source,
      selectedPages.map((page) => page.index),
    );
    copied.forEach((pdfPage, index) => {
      const extra = selectedPages[index].rotation % 360;
      if (extra !== 0) {
        const current = pdfPage.getRotation().angle;
        pdfPage.setRotation(degrees((current + extra) % 360));
      }
      target.addPage(pdfPage);
    });
  }

  async function exportOrganized() {
    if (!bytes) return;
    setWorking("organized");
    setError(null);
    setSuccess(null);
    try {
      const source = await loadPdfLib(bytes.slice());
      const target = await PDFDocument.create();
      await buildPdf(pages, target, source);
      const out = await savePdfBytes(target);
      downloadBlob(pdfBlob(out), outputFilename(fileName, "organized", "pdf"));
      setSuccess(`Saved ${pages.length} page${pages.length === 1 ? "" : "s"} as one organized PDF.`);
    } catch (err) {
      setError(errorMessage(err, "The organized PDF could not be saved."));
    } finally {
      setWorking(null);
    }
  }

  async function exportSelected() {
    if (!bytes) return;
    const selectedPages = pages.filter((page) => page.selected);
    if (selectedPages.length === 0) {
      setError("Select at least one page first.");
      return;
    }
    setWorking("selected");
    setError(null);
    setSuccess(null);
    try {
      const source = await loadPdfLib(bytes.slice());
      const target = await PDFDocument.create();
      await buildPdf(selectedPages, target, source);
      const out = await savePdfBytes(target);
      downloadBlob(pdfBlob(out), outputFilename(fileName, "selected", "pdf"));
      setSuccess(`Extracted ${selectedPages.length} selected page${selectedPages.length === 1 ? "" : "s"} into a new PDF.`);
    } catch (err) {
      setError(errorMessage(err, "The selected pages could not be extracted."));
    } finally {
      setWorking(null);
    }
  }

  async function splitToZip() {
    if (!bytes) return;
    setWorking("split");
    setError(null);
    setSuccess(null);
    try {
      const source = await loadPdfLib(bytes.slice());
      const base = stripExtension(fileName) || "document";
      const files: Array<{ name: string; blob: Blob }> = [];
      for (let i = 0; i < pages.length; i += 1) {
        const target = await PDFDocument.create();
        await buildPdf([pages[i]], target, source);
        const out = await savePdfBytes(target);
        files.push({ name: `${base}-page-${String(i + 1).padStart(2, "0")}.pdf`, blob: pdfBlob(out) });
      }
      await downloadZip(files, `${base}-split.zip`);
      setSuccess(`Split ${pages.length} page${pages.length === 1 ? "" : "s"} into separate PDFs and downloaded them as a ZIP.`);
    } catch (err) {
      setError(errorMessage(err, "The PDF could not be split."));
    } finally {
      setWorking(null);
    }
  }

  if (!pdf) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <FileText size={17} className="text-cosmic" aria-hidden="true" /> Organize PDF pages
          </div>
          <span className="badge badge-neutral">Reorder · Rotate · Split</span>
        </div>
        <div className="workspace-body space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-16 text-sm text-ink-2" role="status">
              <Loader2 size={18} className="animate-spin text-cosmic" aria-hidden="true" /> Loading pages…
            </div>
          ) : (
            <FileDropzone
              accept="application/pdf,.pdf"
              onFiles={handleFiles}
              title="Drop a PDF here, or click to browse"
              hint="See every page as a thumbnail. Reorder, rotate, delete or select pages, then save a new PDF, extract pages or split everything into a ZIP."
              icon={<FileText size={21} aria-hidden="true" />}
              testId="organize-dropzone"
            />
          )}
          {error ? <Notice tone="error">{error}</Notice> : null}
        </div>
      </div>
    );
  }

  const selectedCount = pages.filter((page) => page.selected).length;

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
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden="true" /> Open another
          </button>
          <button type="button" onClick={exportOrganized} disabled={working !== null || pages.length === 0} className="btn btn-cosmic btn-sm" data-testid="save-organized">
            {working === "organized" ? <Busy label="Saving…" /> : <><Download size={14} aria-hidden="true" /> Save PDF</>}
          </button>
        </div>
      </div>

      <div className="workspace-body space-y-4">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2 p-2.5">
          <span className="text-xs font-semibold text-ink-2">
            {pages.length} page{pages.length === 1 ? "" : "s"} in document
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => selectAll(true)} className="btn btn-secondary btn-sm">
              <CheckSquare size={14} aria-hidden="true" /> Select all
            </button>
            <button type="button" onClick={() => selectAll(false)} className="btn btn-secondary btn-sm" disabled={selectedCount === 0}>
              <Square size={14} aria-hidden="true" /> Clear selection
            </button>
            <button type="button" onClick={resetOrder} className="btn btn-ghost btn-sm">
              <RotateCcw size={14} aria-hidden="true" /> Reset order
            </button>
          </div>
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {pages.length === 0 ? (
          <Notice tone="warning">All pages were removed. Reset the order or open another PDF to start again.</Notice>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" data-testid="organize-grid">
            {pages.map((page, index) => (
              <div
                key={page.id}
                className={`rounded-2xl border p-2.5 transition-colors ${
                  page.selected ? "border-cosmic bg-cosmic-softer" : "border-line bg-surface"
                }`}
              >
                <div className="relative">
                  <OrgThumb pdf={pdf} pageIndex={page.index} rotation={page.rotation} />
                  <span className="absolute left-2 top-2 rounded-lg bg-ink/85 px-1.5 py-0.5 font-mono text-[0.66rem] font-bold text-surface">
                    #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSelected(page.id)}
                    className={`absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg border transition-colors ${
                      page.selected ? "border-cosmic bg-cosmic text-white" : "border-line bg-surface/95 text-ink-3 hover:text-ink"
                    }`}
                    aria-label={page.selected ? `Deselect page ${index + 1}` : `Select page ${index + 1}`}
                    aria-pressed={page.selected}
                  >
                    {page.selected ? <CheckSquare size={15} aria-hidden="true" /> : <Square size={15} aria-hidden="true" />}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <span className="pl-1 text-[0.72rem] font-medium text-ink-3">
                    Page {page.index + 1}
                    {page.rotation !== 0 ? ` · ${page.rotation}°` : ""}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => movePage(index, -1)}
                      disabled={index === 0}
                      className="icon-btn icon-btn-sm !h-7 !w-7 !rounded-lg"
                      aria-label={`Move page ${index + 1} earlier`}
                    >
                      <ArrowLeft size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePage(index, 1)}
                      disabled={index === pages.length - 1}
                      className="icon-btn icon-btn-sm !h-7 !w-7 !rounded-lg"
                      aria-label={`Move page ${index + 1} later`}
                    >
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotatePage(page.id)}
                      className="icon-btn icon-btn-sm !h-7 !w-7 !rounded-lg"
                      aria-label={`Rotate page ${index + 1}`}
                    >
                      <RotateCw size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(page.id)}
                      className="icon-btn icon-btn-sm !h-7 !w-7 !rounded-lg hover:!border-danger hover:!text-danger"
                      aria-label={`Delete page ${index + 1}`}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="sticky-actions rounded-2xl border border-line bg-surface/95 p-3 shadow-[var(--shadow-md)] backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={exportOrganized} disabled={working !== null || pages.length === 0} className="btn btn-cosmic btn-sm">
              {working === "organized" ? <Busy label="Saving…" /> : <><Download size={14} aria-hidden="true" /> Save organized PDF</>}
            </button>
            <button type="button" onClick={exportSelected} disabled={working !== null || selectedCount === 0} className="btn btn-secondary btn-sm">
              {working === "selected" ? <Busy label="Extracting…" /> : <><Download size={14} aria-hidden="true" /> Extract selected ({selectedCount})</>}
            </button>
            <button type="button" onClick={splitToZip} disabled={working !== null || pages.length === 0} className="btn btn-secondary btn-sm">
              {working === "split" ? <Busy label="Splitting…" /> : <><FileArchive size={14} aria-hidden="true" /> Split all pages (ZIP)</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
