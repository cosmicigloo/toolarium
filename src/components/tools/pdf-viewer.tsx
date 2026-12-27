"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Eye,
  FileText,
  Loader2,
  Lock,
  Minus,
  Plus,
  Printer,
  RotateCw,
  Search,
  X,
} from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { PdfWebPromo } from "@/components/tools/pdf-web-promo";
import { Busy, Notice } from "@/components/tools/ui";
import {
  destroyPdf,
  isPdfPasswordError,
  loadPdf,
  searchPdf,
  type PdfDocumentProxy,
  type PdfSearchMatch,
} from "@/lib/pdfjs";
import { clamp, errorMessage, isPdfFile, outputFilename } from "@/lib/utils";

function PageThumb({
  pdf,
  pageNumber,
  active,
  onSelect,
}: {
  pdf: PdfDocumentProxy;
  pageNumber: number;
  active: boolean;
  onSelect: (page: number) => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const node = buttonRef.current;
    if (!node || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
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
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 132 / base.width });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        task = page.render({ canvas, viewport }) as unknown as { cancel: () => void; promise: Promise<void> };
        await task.promise;
      } catch {
        // Cancelled or thumbnail failed — the page number remains visible.
      }
    })();
    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // Ignore cancel errors.
      }
    };
  }, [pdf, pageNumber, visible]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => onSelect(pageNumber)}
      className={`group flex w-24 shrink-0 flex-col items-center gap-1.5 rounded-xl border p-1.5 text-center transition-colors lg:w-full ${
        active ? "border-cosmic bg-cosmic-softer" : "border-transparent hover:border-line hover:bg-surface-2"
      }`}
      aria-label={`Go to page ${pageNumber}`}
      aria-current={active ? "page" : undefined}
    >
      <span className="thumb-frame flex min-h-16 w-full items-center justify-center bg-white">
        <canvas ref={canvasRef} className="block h-auto w-full" />
      </span>
      <span className={`text-[0.7rem] font-semibold ${active ? "text-cosmic-ink" : "text-ink-3"}`}>{pageNumber}</span>
    </button>
  );
}

export function PdfViewer() {
  const [fileName, setFileName] = useState("");
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [pdf, setPdf] = useState<PdfDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PdfSearchMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [printing, setPrinting] = useState(false);

  const viewerRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PdfDocumentProxy | null>(null);

  useEffect(() => {
    pdfRef.current = pdf;
  }, [pdf]);

  useEffect(() => {
    return () => {
      void destroyPdf(pdfRef.current);
    };
  }, []);

  // Track available width for fit-to-width rendering.
  useEffect(() => {
    const node = canvasWrapRef.current;
    if (!node) return;
    const update = () => setContainerWidth(Math.max(200, Math.floor(node.clientWidth - 4)));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [pdf]);

  const openBytes = useCallback(async (bytes: Uint8Array, name: string, pwd?: string) => {
    setLoading(true);
    setError(null);
    setPasswordError(null);
    try {
      const doc = await loadPdf(bytes, { password: pwd });
      await destroyPdf(pdfRef.current);
      pdfRef.current = doc;
      setPdf(doc);
      setFileName(name);
      setFileBytes(bytes);
      setNeedsPassword(false);
      setPassword("");
      setPageNumber(1);
      setPageInput("1");
      setZoom(1);
      setRotation(0);
      setSearchQuery("");
      setSearchResults(null);
    } catch (err) {
      if (isPdfPasswordError(err)) {
        setNeedsPassword(true);
        setFileBytes(bytes);
        setFileName(name);
        const message = errorMessage(err, "");
        const wrong = /incorrect/i.test(message) || (err as { code?: number })?.code === 2;
        setPasswordError(wrong ? "That password didn’t work. Try again." : null);
      } else {
        setError(errorMessage(err, "This PDF could not be opened."));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      setError("Please choose a PDF file.");
      return;
    }
    setError(null);
    setPdf(null);
    await destroyPdf(pdfRef.current);
    pdfRef.current = null;
    setNeedsPassword(false);
    setPasswordError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await openBytes(bytes, file.name);
    } catch (err) {
      setError(errorMessage(err, "Could not read that file."));
    }
  }

  function resetViewer() {
    void destroyPdf(pdfRef.current);
    pdfRef.current = null;
    setPdf(null);
    setFileBytes(null);
    setFileName("");
    setNeedsPassword(false);
    setPassword("");
    setPasswordError(null);
    setError(null);
    setSearchResults(null);
    setSearchQuery("");
  }

  async function submitPassword(event: React.FormEvent) {
    event.preventDefault();
    if (!fileBytes) return;
    if (!password) {
      setPasswordError("Enter the PDF password.");
      return;
    }
    await openBytes(fileBytes, fileName, password);
  }

  // Render the current page.
  useEffect(() => {
    if (!pdf || containerWidth <= 0) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        setRendering(true);
        const base = page.getViewport({ scale: 1, rotation });
        const fitScale = containerWidth / base.width;
        const cssScale = Math.max(0.1, fitScale * zoom);
        const viewport = page.getViewport({ scale: cssScale, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        task = page.render({
          canvas,
          viewport,
          transform: [dpr, 0, 0, dpr, 0, 0],
        }) as unknown as { cancel: () => void; promise: Promise<void> };
        await task.promise;
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (!cancelled && name !== "RenderingCancelledException") {
          setError("This page could not be rendered.");
        }
      } finally {
        if (!cancelled) setRendering(false);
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
  }, [pdf, pageNumber, zoom, rotation, containerWidth]);

  function goToPage(page: number) {
    if (!pdf) return;
    const next = clamp(page, 1, pdf.numPages);
    setPageNumber(next);
    setPageInput(String(next));
  }

  function commitPageInput() {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) goToPage(parsed);
    else setPageInput(String(pageNumber));
  }

  async function runSearch(event?: React.FormEvent) {
    event?.preventDefault();
    if (!pdf) return;
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const results = await searchPdf(pdf, query);
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }

  async function toggleFullscreen() {
    const node = viewerRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
    } catch {
      // Fullscreen may be blocked; ignore.
    }
  }

  async function printPdf() {
    if (!pdf) return;
    setPrinting(true);
    try {
      const images: string[] = [];
      for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
        const page = await pdf.getPage(pageNo);
        const base = page.getViewport({ scale: 1, rotation });
        const viewport = page.getViewport({ scale: Math.min(2, 1400 / base.width), rotation });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvas, viewport }).promise;
        images.push(canvas.toDataURL("image/jpeg", 0.9));
      }
      const frame = document.createElement("iframe");
      frame.style.position = "fixed";
      frame.style.right = "0";
      frame.style.bottom = "0";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.setAttribute("aria-hidden", "true");
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      if (!doc) throw new Error("Printing is not available in this browser.");
      doc.open();
      doc.write(
        `<!doctype html><html><head><title>${outputFilename(fileName || "document.pdf", "", "pdf").replace(/\.pdf$/, "")}</title><style>@page{margin:0}body{margin:0}img{display:block;width:100%;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>${images
          .map((src) => `<img src="${src}" alt="">`)
          .join("")}</body></html>`,
      );
      doc.close();
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      window.setTimeout(() => frame.remove(), 60000);
    } catch (err) {
      setError(errorMessage(err, "Could not prepare the PDF for printing."));
    } finally {
      setPrinting(false);
    }
  }

  if (!pdf && !needsPassword) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Eye size={17} className="text-cosmic" aria-hidden="true" /> Open a PDF
          </div>
          <span className="badge badge-neutral">PDF</span>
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
              hint="Read, search, zoom, rotate, print and go fullscreen. Files are opened locally with PDF.js and never uploaded."
              icon={<FileText size={21} aria-hidden="true" />}
              testId="pdf-dropzone"
            />
          )}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <PdfWebPromo />
        </div>
      </div>
    );
  }

  if (needsPassword) {
    return (
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Lock size={17} className="text-cosmic" aria-hidden="true" /> Password-protected PDF
          </div>
          <button type="button" onClick={resetViewer} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden="true" /> Choose another file
          </button>
        </div>
        <div className="workspace-body">
          <div className="mx-auto max-w-md py-4 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
              <Lock size={25} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-ink">This PDF is locked</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Enter the password for <span className="font-semibold text-ink">{fileName}</span>. It is used only in your
              browser to unlock the file.
            </p>
            <form onSubmit={submitPassword} className="mt-5 space-y-3 text-left">
              <div>
                <label htmlFor="pdf-password" className="label">
                  Password
                </label>
                <input
                  id="pdf-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input"
                  autoComplete="off"
                  autoFocus
                  placeholder="Enter PDF password"
                  data-testid="pdf-password"
                />
              </div>
              {passwordError ? <Notice tone="error">{passwordError}</Notice> : null}
              <button type="submit" className="btn btn-cosmic w-full" disabled={loading}>
                {loading ? <Busy label="Unlocking…" /> : "Unlock PDF"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!pdf) return null;

  return (
    <div ref={viewerRef} className="workspace bg-surface-2">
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
          <button type="button" onClick={printPdf} disabled={printing} className="btn btn-secondary btn-sm">
            {printing ? <Busy label="Preparing…" /> : <><Printer size={14} aria-hidden="true" /> Print</>}
          </button>
          <button type="button" onClick={toggleFullscreen} className="btn btn-secondary btn-sm">
            <Expand size={14} aria-hidden="true" /> Fullscreen
          </button>
          <button type="button" onClick={resetViewer} className="btn btn-ghost btn-sm">
            Open another
          </button>
        </div>
      </div>

      <div className="border-b border-line bg-surface-2 p-3 sm:px-4">
        <PdfWebPromo />
      </div>

      <div className="flex flex-col lg:flex-row">
        {/* Thumbnails */}
        <aside
          className="flex max-h-36 shrink-0 gap-1.5 overflow-x-auto border-b border-line bg-surface p-2.5 lg:max-h-[74vh] lg:w-40 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r"
          aria-label="Page thumbnails"
        >
          {Array.from({ length: pdf.numPages }, (_, index) => index + 1).map((page) => (
            <PageThumb key={page} pdf={pdf} pageNumber={page} active={page === pageNumber} onSelect={goToPage} />
          ))}
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface px-3 py-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => goToPage(pageNumber - 1)}
                disabled={pageNumber <= 1}
                className="icon-btn icon-btn-sm"
                aria-label="Previous page"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <label className="flex items-center gap-1.5 text-xs text-ink-2">
                <span className="sr-only">Page number</span>
                <input
                  value={pageInput}
                  onChange={(event) => setPageInput(event.target.value.replace(/[^\d]/g, ""))}
                  onBlur={commitPageInput}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitPageInput();
                    }
                  }}
                  className="input input-sm w-12 text-center font-mono"
                  inputMode="numeric"
                  aria-label="Current page"
                />
                <span className="whitespace-nowrap font-medium">/ {pdf.numPages}</span>
              </label>
              <button
                type="button"
                onClick={() => goToPage(pageNumber + 1)}
                disabled={pageNumber >= pdf.numPages}
                className="icon-btn icon-btn-sm"
                aria-label="Next page"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((value) => clamp(Number((value - 0.15).toFixed(2)), 0.4, 3))}
                disabled={zoom <= 0.4}
                className="icon-btn icon-btn-sm"
                aria-label="Zoom out"
              >
                <Minus size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="rounded-lg px-2 py-1 font-mono text-[0.72rem] font-semibold text-ink-2 hover:bg-surface-2"
                title="Fit to width"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((value) => clamp(Number((value + 0.15).toFixed(2)), 0.4, 3))}
                disabled={zoom >= 3}
                className="icon-btn icon-btn-sm"
                aria-label="Zoom in"
              >
                <Plus size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((value) => (value + 90) % 360)}
                className="icon-btn icon-btn-sm"
                aria-label="Rotate page clockwise"
                title="Rotate clockwise"
              >
                <RotateCw size={15} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={runSearch} className="ml-auto flex min-w-[11rem] flex-1 items-center gap-1 sm:max-w-xs">
              <div className="relative min-w-0 flex-1">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    if (!event.target.value) setSearchResults(null);
                  }}
                  placeholder="Search text…"
                  aria-label="Search in PDF"
                  className="input input-sm pl-8"
                />
              </div>
              <button type="submit" className="btn btn-cosmic btn-sm" disabled={searching || !searchQuery.trim()}>
                {searching ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : "Find"}
              </button>
            </form>
          </div>

          {error ? (
            <div className="p-3">
              <Notice tone="error">{error}</Notice>
            </div>
          ) : null}

          {searchResults !== null ? (
            <div className="border-b border-line bg-surface px-3 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-2">
                  {searchResults.length === 0
                    ? `No matches for “${searchQuery.trim()}”`
                    : `${searchResults.reduce((total, item) => total + item.count, 0)} matches on ${searchResults.length} page${searchResults.length === 1 ? "" : "s"}`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchResults(null);
                    setSearchQuery("");
                  }}
                  className="icon-btn icon-btn-sm"
                  aria-label="Clear search results"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              {searchResults.length > 0 ? (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                  {searchResults.map((result) => (
                    <li key={result.page}>
                      <button
                        type="button"
                        onClick={() => goToPage(result.page)}
                        className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-surface-2 ${
                          result.page === pageNumber ? "bg-cosmic-softer" : ""
                        }`}
                      >
                        <span className="badge badge-cosmic shrink-0">p. {result.page}</span>
                        <span className="min-w-0 flex-1 text-ink-2">{result.snippet}</span>
                        <span className="shrink-0 font-mono text-[0.65rem] text-ink-3">×{result.count}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {/* Canvas area */}
          <div className="relative max-h-[74vh] min-h-[24rem] overflow-auto p-3 sm:p-5" data-testid="pdf-canvas-area">
            <div ref={canvasWrapRef} className="mx-auto w-full">
              <div className="relative mx-auto w-fit">
                <canvas
                  ref={canvasRef}
                  className="block rounded-sm bg-white shadow-[0_10px_35px_-12px_rgba(15,20,35,0.45)]"
                  data-testid="pdf-canvas"
                />
                {rendering ? (
                  <div className="absolute inset-0 grid place-items-center rounded-sm bg-white/45 backdrop-blur-[1px]">
                    <Loader2 size={22} className="animate-spin text-cosmic" aria-hidden="true" />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
