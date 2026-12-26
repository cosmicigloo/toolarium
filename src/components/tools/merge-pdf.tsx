"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Combine, Download, FileText, GripVertical, Loader2, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { Busy, Notice } from "@/components/tools/ui";
import { appendPdfPages, loadPdfLib, pdfBlob, resolvePageSelection, savePdfBytes, PDFDocument } from "@/lib/pdf-lib";
import { downloadBlob, errorMessage, formatBytes, isPdfFile, outputFilename } from "@/lib/utils";

type MergeItem = {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  pageCount: number;
  range: string;
};

function makeId(): string {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function MergePdf() {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  async function handleFiles(files: File[]) {
    setAdding(true);
    setError(null);
    setSuccess(null);
    const added: MergeItem[] = [];
    const problems: string[] = [];
    for (const file of files) {
      if (!isPdfFile(file)) {
        problems.push(`“${file.name}” is not a PDF.`);
        continue;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await loadPdfLib(bytes.slice());
        added.push({
          id: makeId(),
          name: file.name,
          size: file.size,
          bytes,
          pageCount: doc.getPageCount(),
          range: "",
        });
      } catch (err) {
        problems.push(`“${file.name}”: ${errorMessage(err, "could not be read.")}`);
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

  function reorder(from: number, to: number) {
    if (from === to) return;
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setSuccess(null);
  }

  function remove(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
    setError(null);
    setSuccess(null);
  }

  function clearAll() {
    setItems([]);
    setError(null);
    setSuccess(null);
  }

  async function merge() {
    if (items.length < 2) {
      setError("Add at least two PDFs to merge.");
      return;
    }
    setMerging(true);
    setError(null);
    setSuccess(null);
    try {
      const merged = await PDFDocument.create();
      let totalPages = 0;
      for (const item of items) {
        const pages = resolvePageSelection(item.range, item.pageCount, `“${item.name}”`);
        const source = await loadPdfLib(item.bytes.slice());
        totalPages += await appendPdfPages(merged, source, pages);
      }
      if (totalPages === 0) throw new Error("No pages were selected.");
      const bytes = await savePdfBytes(merged);
      downloadBlob(pdfBlob(bytes), outputFilename(items[0].name, "merged", "pdf"));
      setSuccess(`Merged ${items.length} files into one PDF with ${totalPages} page${totalPages === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(errorMessage(err, "The PDFs could not be merged."));
    } finally {
      setMerging(false);
    }
  }

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Combine size={17} className="text-cosmic" aria-hidden="true" /> Merge PDF files
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 ? (
            <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm">
              Clear all
            </button>
          ) : null}
          <button
            type="button"
            onClick={merge}
            disabled={merging || adding || items.length < 2}
            className="btn btn-cosmic btn-sm"
            data-testid="merge-button"
          >
            {merging ? <Busy label="Merging…" /> : <><Download size={14} aria-hidden="true" /> Merge PDF</>}
          </button>
        </div>
      </div>

      <div className="workspace-body space-y-4">
        <FileDropzone
          accept="application/pdf,.pdf"
          multiple
          onFiles={handleFiles}
          disabled={adding}
          compact={items.length > 0}
          title={adding ? "Reading PDFs…" : items.length > 0 ? "Add more PDFs" : "Drop PDFs here, or click to browse"}
          hint="Add two or more PDFs. You can reorder them and pick page ranges before merging. Files never leave your device."
          icon={adding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <FileText size={21} aria-hidden="true" />}
          testId="merge-dropzone"
        />

        {error ? <Notice tone="error">{error}</Notice> : null}
        {success ? <Notice tone="success">{success}</Notice> : null}

        {items.length > 0 ? (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-2">
                {items.length} file{items.length === 1 ? "" : "s"} · {items.reduce((sum, item) => sum + item.pageCount, 0)} pages
                total
              </p>
              <p className="text-[0.72rem] text-ink-3">Drag rows or use the arrows to reorder</p>
            </div>
            <ul className="space-y-2" data-testid="merge-list">
              {items.map((item, index) => (
                <li
                  key={item.id}
                  draggable
                  onDragStart={(event) => {
                    setDragIndex(index);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", String(index));
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = dragIndex ?? Number(event.dataTransfer.getData("text/plain"));
                    if (Number.isFinite(from)) reorder(from, index);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`file-row flex-wrap transition-colors sm:flex-nowrap ${
                    dragIndex === index ? "border-cosmic bg-cosmic-softer" : ""
                  }`}
                >
                  <span className="hidden cursor-grab text-ink-3 sm:block" aria-hidden="true">
                    <GripVertical size={16} />
                  </span>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cosmic-soft font-mono text-xs font-bold text-cosmic-ink">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink" title={item.name}>
                      {item.name}
                    </p>
                    <p className="text-[0.72rem] text-ink-3">
                      {item.pageCount} page{item.pageCount === 1 ? "" : "s"} · {formatBytes(item.size)}
                    </p>
                  </div>
                  <div className="flex w-full items-center gap-1.5 sm:w-auto">
                    <label className="sr-only" htmlFor={`range-${item.id}`}>
                      Page range for {item.name}
                    </label>
                    <input
                      id={`range-${item.id}`}
                      value={item.range}
                      onChange={(event) => {
                        const value = event.target.value;
                        setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, range: value } : entry)));
                      }}
                      placeholder="All pages, or 1-3, 5"
                      className="input input-sm w-full font-mono sm:w-40"
                    />
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      className="icon-btn icon-btn-sm"
                      aria-label={`Move ${item.name} up`}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === items.length - 1}
                      className="icon-btn icon-btn-sm"
                      aria-label={`Move ${item.name} down`}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="icon-btn icon-btn-sm hover:!border-danger hover:!text-danger"
                      aria-label={`Remove ${item.name}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-5 text-center text-[0.82rem] text-ink-3">
            No PDFs added yet. The merged file keeps the order shown here.
          </div>
        )}

        {items.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 px-3.5 py-3">
            <p className="text-[0.8rem] text-ink-2">
              Page ranges are optional — leave blank for every page. Example: <span className="font-mono text-ink">1-3, 5</span>
            </p>
            <button type="button" onClick={merge} disabled={merging || items.length < 2} className="btn btn-cosmic btn-sm">
              {merging ? <Busy label="Merging…" /> : <><Download size={14} aria-hidden="true" /> Merge & download</>}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
