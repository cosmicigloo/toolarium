"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowDownUp, Binary, Download, Eraser, FileUp, ImageDown, Sparkles, Upload } from "lucide-react";
import { CopyButton, Notice } from "@/components/tools/ui";
import {
  base64ToBytes,
  bytesToBase64,
  decodeBase64Text,
  encodeBase64Text,
} from "@/lib/code";
import { cn, downloadBlob, downloadText, errorMessage, formatBytes, mimeToExtension } from "@/lib/utils";

type Direction = "encode" | "decode";
type Tab = "text" | "file";

const SAMPLE_TEXT = "Hello, Toolarium! 🚀 Everything stays in your browser.";

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  return `data:${mime || "application/octet-stream"};base64,${bytesToBase64(bytes)}`;
}

function detectMime(bytes: Uint8Array): string {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "application/pdf";
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) return "application/zip";
  if (bytes.length >= 4 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return "audio/wav";
  // Check if it looks like UTF-8 text.
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice(0, Math.min(bytes.length, 512)));
    return "text/plain";
  } catch {
    return "application/octet-stream";
  }
}

function TextMode() {
  const [direction, setDirection] = useState<Direction>("encode");
  const [input, setInput] = useState("");
  const [urlSafe, setUrlSafe] = useState(false);

  const { output, error: liveError } = useMemo(() => {
    if (!input) return { output: "", error: null as string | null };
    if (direction === "encode") return { output: encodeBase64Text(input, urlSafe), error: null };
    const decoded = decodeBase64Text(input);
    if (decoded.ok) return { output: decoded.text, error: null };
    return { output: "", error: decoded.error };
  }, [input, direction, urlSafe]);

  function swapDirection() {
    setDirection((current) => (current === "encode" ? "decode" : "encode"));
    if (output) setInput(output);
  }

  function swapInputOutput() {
    if (output) setInput(output);
  }

  const inputBytes = new TextEncoder().encode(input).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3">
        <div className="segmented" role="group" aria-label="Conversion direction">
          <button
            type="button"
            onClick={() => setDirection("encode")}
            className={cn("segmented-btn", direction === "encode" ? "segmented-btn-active" : "")}
            aria-pressed={direction === "encode"}
            data-testid="b64-direction-encode"
          >
            Text → Base64
          </button>
          <button
            type="button"
            onClick={() => setDirection("decode")}
            className={cn("segmented-btn", direction === "decode" ? "segmented-btn-active" : "")}
            aria-pressed={direction === "decode"}
            data-testid="b64-direction-decode"
          >
            Base64 → Text
          </button>
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={urlSafe}
            onChange={(event) => setUrlSafe(event.target.checked)}
            className="checkbox"
            disabled={direction === "decode"}
          />
          URL-safe alphabet (− and _)
        </label>
        <button type="button" onClick={swapDirection} className="btn btn-secondary btn-sm ml-auto">
          <ArrowDownUp size={14} aria-hidden="true" /> Swap direction
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-stretch">
        <div className="flex min-h-[15rem] flex-col">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="b64-input" className="text-xs font-bold text-ink">
              {direction === "encode" ? "Plain text (UTF-8)" : "Base64"}
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setInput(SAMPLE_TEXT);
                  setDirection("encode");
                }}
                className="btn btn-ghost btn-sm !h-7 !px-2 !text-[0.72rem]"
              >
                <Sparkles size={13} aria-hidden="true" /> Sample
              </button>
              <button
                type="button"
                onClick={() => setInput("")}
                disabled={!input}
                className="btn btn-ghost btn-sm !h-7 !px-2 !text-[0.72rem]"
              >
                <Eraser size={13} aria-hidden="true" /> Clear
              </button>
            </div>
          </div>
          <textarea
            id="b64-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={direction === "encode" ? "Type or paste text to encode…" : "Paste Base64 to decode…"}
            className="textarea min-h-[12rem] flex-1 font-mono text-[0.84rem] leading-relaxed"
            spellCheck={false}
            data-testid="b64-input"
          />
          <p className="mt-1.5 text-[0.72rem] text-ink-3">{input ? formatBytes(inputBytes) : "—"}</p>
        </div>

        <div className="hidden items-center justify-center lg:flex">
          <button
            type="button"
            onClick={swapInputOutput}
            disabled={!output}
            className="grid h-9 w-9 place-items-center rounded-full bg-cosmic-soft text-cosmic-ink transition-colors hover:bg-cosmic hover:text-white disabled:opacity-40"
            aria-label="Use output as input"
            title="Use output as input"
          >
            <ArrowDownUp size={16} className="rotate-90" aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-[15rem] flex-col">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink">{direction === "encode" ? "Base64 output" : "Decoded text"}</span>
            <div className="flex items-center gap-1.5">
              <CopyButton text={output} label="Copy" testId="b64-copy" />
              <button
                type="button"
                onClick={() => downloadText(output, direction === "encode" ? "toolarium-base64.txt" : "toolarium-decoded.txt")}
                disabled={!output}
                className="btn btn-secondary btn-sm"
              >
                <Download size={14} aria-hidden="true" /> .txt
              </button>
            </div>
          </div>
          <textarea
            value={output}
            readOnly
            placeholder="Result appears here…"
            className="textarea min-h-[12rem] flex-1 border-cosmic/30 bg-cosmic-softer font-mono text-[0.84rem] leading-relaxed"
            spellCheck={false}
            data-testid="b64-output"
            aria-live="polite"
          />
          <p className="mt-1.5 text-[0.72rem] text-ink-3">
            {output ? `${output.length.toLocaleString()} characters` : "—"}
          </p>
        </div>
      </div>

      {liveError ? (
        <Notice tone="error">{liveError}</Notice>
      ) : null}
      <Notice tone="info">
        Base64 is an encoding, not encryption — anyone can decode it. Use it for data transfer, never for secrets.
        Unicode text is encoded as UTF-8 first, so emoji and accents survive the round trip.
      </Notice>
    </div>
  );
}

function FileMode() {
  const [direction, setDirection] = useState<Direction>("encode");
  const [file, setFile] = useState<File | null>(null);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [decodedBytes, setDecodedBytes] = useState<Uint8Array | null>(null);
  const [decodedMime, setDecodedMime] = useState("application/octet-stream");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(next: File | null) {
    if (!next) return;
    setFile(next);
    setError(null);
    setOutput("");
    setDecodedBytes(null);
    if (direction === "decode" && next.size > 15 * 1024 * 1024) {
      setError("Base64 text files up to 15 MB are supported for decoding.");
      return;
    }
    setBusy(true);
    try {
      if (direction === "encode") {
        if (next.size > 20 * 1024 * 1024) {
          setError("Files up to 20 MB are supported for encoding.");
          return;
        }
        const bytes = new Uint8Array(await next.arrayBuffer());
        setOutput(bytesToBase64(bytes));
      } else {
        const text = await next.text();
        const decoded = base64ToBytes(text);
        if (!decoded.ok) {
          setError(decoded.error);
          return;
        }
        setDecodedBytes(decoded.bytes);
        setDecodedMime(detectMime(decoded.bytes));
        setOutput(text.replace(/\s+/g, ""));
      }
    } catch (err) {
      setError(errorMessage(err, "That file could not be read."));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setFile(null);
    setOutput("");
    setError(null);
    setDecodedBytes(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function switchDirection(next: Direction) {
    setDirection(next);
    reset();
  }

  const baseName = file ? file.name.replace(/\.[^.]+$/, "") : "file";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3">
        <div className="segmented" role="group" aria-label="File conversion direction">
          <button
            type="button"
            onClick={() => switchDirection("encode")}
            className={cn("segmented-btn", direction === "encode" ? "segmented-btn-active" : "")}
            aria-pressed={direction === "encode"}
            data-testid="b64-file-encode"
          >
            <FileUp size={13} aria-hidden="true" /> File → Base64
          </button>
          <button
            type="button"
            onClick={() => switchDirection("decode")}
            className={cn("segmented-btn", direction === "decode" ? "segmented-btn-active" : "")}
            aria-pressed={direction === "decode"}
            data-testid="b64-file-decode"
          >
            <ImageDown size={13} aria-hidden="true" /> Base64 → File
          </button>
        </div>
        {file ? (
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm ml-auto">
            <Eraser size={14} aria-hidden="true" /> Clear
          </button>
        ) : null}
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFile(event.dataTransfer.files?.[0] ?? null);
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-5 text-center transition-colors",
          dragging ? "border-cosmic bg-cosmic-softer" : "border-line-strong bg-surface-2",
        )}
        data-testid="b64-dropzone"
      >
        <input
          ref={inputRef}
          type="file"
          accept={direction === "encode" ? undefined : ".txt,text/plain,.b64,application/octet-stream"}
          className="sr-only"
          id="b64-file-input"
          onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
          data-testid="b64-file-input"
        />
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
          {direction === "encode" ? <Upload size={22} aria-hidden="true" /> : <Binary size={22} aria-hidden="true" />}
        </span>
        <p className="mt-3 text-sm font-bold text-ink">
          {busy ? "Reading file…" : direction === "encode" ? "Drop any file to encode as Base64" : "Drop a Base64 .txt file to decode"}
        </p>
        <p className="mt-1 text-[0.8rem] text-ink-3">
          {direction === "encode" ? "Images, PDFs, documents — up to 20 MB. Encoded locally." : "Plain Base64 text (data: URL prefixes are fine) up to 15 MB."}
        </p>
        <label htmlFor="b64-file-input" className="btn btn-cosmic btn-sm mt-3 cursor-pointer">
          <Upload size={14} aria-hidden="true" /> Choose file
        </label>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}

      {file && direction === "encode" && output ? (
        <div className="rounded-2xl border border-line bg-surface p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{file.name}</p>
              <p className="text-[0.75rem] text-ink-3">
                {formatBytes(file.size)} → {formatBytes(output.length)} Base64 text ({output.length.toLocaleString()} chars)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton text={output} label="Copy Base64" testId="b64-file-copy" />
              <button
                type="button"
                onClick={() => downloadText(output, `${baseName}.base64.txt`)}
                className="btn btn-cosmic btn-sm"
              >
                <Download size={14} aria-hidden="true" /> Download .txt
              </button>
            </div>
          </div>
          <textarea
            value={output}
            readOnly
            className="textarea mt-3 h-36 font-mono text-[0.74rem] leading-relaxed"
            spellCheck={false}
            data-testid="b64-file-output"
            aria-label="Base64 file output"
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[0.72rem] font-semibold text-ink-3">Data URL:</span>
            <CopyButton
              text={`data:${file.type || "application/octet-stream"};base64,${output}`}
              label="Copy data URL"
              className="!h-7 !px-2 !text-[0.72rem]"
            />
          </div>
        </div>
      ) : null}

      {file && direction === "decode" && decodedBytes ? (
        <div className="rounded-2xl border border-line bg-surface p-3.5" data-testid="b64-decoded-result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">Decoded file</p>
              <p className="text-[0.75rem] text-ink-3">
                {formatBytes(decodedBytes.length)} · detected type: <span className="font-mono">{decodedMime}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([decodedBytes.slice()], { type: decodedMime }), `${baseName}-decoded.${mimeToExtension(decodedMime) === "bin" ? "bin" : mimeToExtension(decodedMime)}`)}
              className="btn btn-cosmic btn-sm"
              data-testid="b64-decoded-download"
            >
              <Download size={14} aria-hidden="true" /> Download file
            </button>
          </div>
          {decodedMime.startsWith("image/") ? (
            <div className="checker-bg mt-3 flex max-h-72 items-center justify-center overflow-hidden rounded-xl border border-line p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={bytesToDataUrl(decodedBytes, decodedMime)} alt="Decoded preview" className="max-h-64 w-auto max-w-full object-contain" />
            </div>
          ) : decodedMime === "text/plain" ? (
            <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-line bg-surface-2 p-3 font-mono text-[0.78rem] leading-relaxed text-ink whitespace-pre-wrap break-words">
              {new TextDecoder().decode(decodedBytes.slice(0, 20000))}
            </pre>
          ) : (
            <p className="mt-3 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[0.8rem] text-ink-2">
              This is binary data ({formatBytes(decodedBytes.length)}). Download it to open with the right app.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function Base64Tool() {
  const [tab, setTab] = useState<Tab>("text");

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Binary size={17} className="text-cosmic" aria-hidden="true" /> Base64 Encoder &amp; Decoder
          </div>
          <div className="tool-tabs" role="tablist" aria-label="Base64 mode">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "text"}
              onClick={() => setTab("text")}
              className={cn("tool-tab", tab === "text" ? "tool-tab-active" : "")}
              data-testid="b64-tab-text"
            >
              Text
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "file"}
              onClick={() => setTab("file")}
              className={cn("tool-tab", tab === "file" ? "tool-tab-active" : "")}
              data-testid="b64-tab-file"
            >
              File
            </button>
          </div>
        </div>
        <div className="workspace-body">{tab === "text" ? <TextMode /> : <FileMode />}</div>
      </div>
    </div>
  );
}
