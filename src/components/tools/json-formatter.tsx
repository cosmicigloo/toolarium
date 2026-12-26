"use client";

import { useMemo, useState } from "react";
import { Braces, CheckCircle2, Download, Eraser, FileJson, Minimize2, Sparkles, TriangleAlert } from "lucide-react";
import { CopyButton, Notice } from "@/components/tools/ui";
import { formatJson, formatJsonValue, minifyJson, parseJson, type JsonIndent } from "@/lib/code";
import { cn, downloadText, formatBytes } from "@/lib/utils";

const SAMPLE = `{"name":"Toolarium","private":true,"tools":[{"slug":"json-formatter","title":"JSON Formatter","offline":true},{"slug":"base64","title":"Base64 Encoder & Decoder","offline":true}],"theme":{"accent":"#6B4BFF","modes":["light","dark"]},"version":1}`;

type Mode = "pretty" | "minify";

function JsonTree({ value, depth = 0 }: { value: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);

  if (value === null) return <span className="text-ink-3">null</span>;
  if (typeof value === "string") return <span className="text-success-ink">&quot;{value}&quot;</span>;
  if (typeof value === "number") return <span className="text-cosmic-ink">{String(value)}</span>;
  if (typeof value === "boolean") return <span className="text-warning-ink">{String(value)}</span>;

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-ink-3">[]</span>;
    return (
      <div>
        <button type="button" onClick={() => setOpen(!open)} className="font-mono text-[0.78rem] font-semibold text-cosmic-ink hover:underline">
          {open ? "▾" : "▸"} Array[{value.length}]
        </button>
        {open ? (
          <ul className="ml-3.5 mt-0.5 space-y-0.5 border-l border-line pl-3">
            {value.map((item, index) => (
              <li key={index} className="font-mono text-[0.78rem] leading-relaxed">
                <span className="mr-1 text-ink-3">{index}:</span>
                <JsonTree value={item} depth={depth + 1} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return <span className="text-ink-3">{"{}"}</span>;
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="font-mono text-[0.78rem] font-semibold text-cosmic-ink hover:underline">
        {open ? "▾" : "▸"} Object{"{"}
        {entries.length}
        {"}"}
      </button>
      {open ? (
        <ul className="ml-3.5 mt-0.5 space-y-0.5 border-l border-line pl-3">
          {entries.map(([key, item]) => (
            <li key={key} className="font-mono text-[0.78rem] leading-relaxed">
              <span className="mr-1 text-ink-2">&quot;{key}&quot;:</span>
              <JsonTree value={item} depth={depth + 1} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function JsonFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<JsonIndent>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [mode, setMode] = useState<Mode>("pretty");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<{ message: string; line: number | null; column: number | null } | null>(null);
  const [status, setStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [lastRan, setLastRan] = useState("");

  const parsed = useMemo(() => (input.trim() ? parseJson(input) : null), [input]);

  function run(nextMode: Mode = mode, nextIndent: JsonIndent = indent, nextSortKeys: boolean = sortKeys) {
    if (!input.trim()) {
      setOutput("");
      setError(null);
      setStatus("idle");
      setLastRan("");
      return;
    }
    const result = nextMode === "minify" ? minifyJson(input) : formatJson(input, { indent: nextIndent, sortKeys: nextSortKeys });
    if (result.ok) {
      setOutput(result.output);
      setError(null);
      setStatus("valid");
      setLastRan(
        nextMode === "minify"
          ? `Minified to ${result.output.length.toLocaleString()} characters.`
          : `Formatted with ${nextIndent === "\t" ? "tabs" : `${nextIndent} spaces`}${nextSortKeys ? " and sorted keys" : ""}.`,
      );
    } else {
      setOutput("");
      setError({ message: result.error, line: result.line, column: result.column });
      setStatus("invalid");
      setLastRan("");
    }
  }

  function rerunIfActive(nextMode: Mode, nextIndent: JsonIndent, nextSortKeys: boolean) {
    if (lastRan || error) run(nextMode, nextIndent, nextSortKeys);
  }

  function loadSample() {
    setInput(SAMPLE);
    setError(null);
    setOutput("");
    setStatus("idle");
    setLastRan("");
  }

  function fixWithFormat() {
    setMode("pretty");
    run("pretty");
  }

  const inputBytes = new Blob([input]).size;
  const outputBytes = new Blob([output]).size;

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Braces size={17} className="text-cosmic" aria-hidden="true" /> JSON Formatter
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={loadSample} className="btn btn-secondary btn-sm">
              <Sparkles size={14} aria-hidden="true" /> Load sample
            </button>
            <button
              type="button"
              onClick={() => {
                setInput("");
                setOutput("");
                setError(null);
                setStatus("idle");
                setLastRan("");
              }}
              disabled={!input}
              className="btn btn-ghost btn-sm"
            >
              <Eraser size={14} aria-hidden="true" /> Clear
            </button>
          </div>
        </div>

        <div className="workspace-body space-y-4">
          {/* Controls */}
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface-2 p-3">
            <div>
              <span className="label">Action</span>
              <div className="segmented" role="group" aria-label="JSON action">
                <button
                  type="button"
                  onClick={() => {
                    setMode("pretty");
                    run("pretty");
                  }}
                  className={cn("segmented-btn", mode === "pretty" ? "segmented-btn-active" : "")}
                  aria-pressed={mode === "pretty"}
                  data-testid="json-pretty"
                >
                  <Sparkles size={13} aria-hidden="true" /> Beautify
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("minify");
                    run("minify");
                  }}
                  className={cn("segmented-btn", mode === "minify" ? "segmented-btn-active" : "")}
                  aria-pressed={mode === "minify"}
                  data-testid="json-minify"
                >
                  <Minimize2 size={13} aria-hidden="true" /> Minify
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="json-indent" className="label">
                Indentation
              </label>
              <select
                id="json-indent"
                value={indent === "\t" ? "tab" : String(indent)}
                onChange={(event) => {
                  const nextIndent: JsonIndent =
                    event.target.value === "tab" ? "\t" : (Number(event.target.value) as 2 | 4);
                  setIndent(nextIndent);
                  setMode("pretty");
                  rerunIfActive("pretty", nextIndent, sortKeys);
                }}
                className="select select-sm !w-auto"
                disabled={mode === "minify"}
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
              </select>
            </div>
            <label className="check-row h-9 pb-1">
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(event) => {
                  const nextSortKeys = event.target.checked;
                  setSortKeys(nextSortKeys);
                  setMode("pretty");
                  rerunIfActive("pretty", indent, nextSortKeys);
                }}
                className="checkbox"
              />
              Sort keys A → Z
            </label>
            <button type="button" onClick={fixWithFormat} className="btn btn-cosmic btn-sm ml-auto" data-testid="json-format-button">
              <Braces size={14} aria-hidden="true" /> Format JSON
            </button>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="flex min-h-[19rem] flex-col">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="json-input" className="text-xs font-bold text-ink">
                  Input JSON
                </label>
                {parsed ? (
                  parsed.ok ? (
                    <span className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-success-ink">
                      <CheckCircle2 size={13} aria-hidden="true" /> Valid JSON
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-danger">
                      <TriangleAlert size={13} aria-hidden="true" /> Invalid JSON
                    </span>
                  )
                ) : null}
              </div>
              <textarea
                id="json-input"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setLastRan("");
                  setError(null);
                  setStatus("idle");
                }}
                placeholder='Paste JSON here, e.g. {"hello":"world"}'
                className="textarea min-h-[16rem] flex-1 font-mono text-[0.82rem] leading-relaxed"
                spellCheck={false}
                data-testid="json-input"
              />
              <p className="mt-1.5 text-[0.72rem] text-ink-3">{formatBytes(inputBytes)}</p>
            </div>

            <div className="flex min-h-[19rem] flex-col">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink">Output</span>
                <div className="flex items-center gap-1.5">
                  <CopyButton text={output} label="Copy" testId="json-copy" />
                  <button
                    type="button"
                    onClick={() => downloadText(output, mode === "minify" ? "toolarium-min.json" : "toolarium-pretty.json", "application/json")}
                    disabled={!output}
                    className="btn btn-secondary btn-sm"
                  >
                    <Download size={14} aria-hidden="true" /> Download
                  </button>
                </div>
              </div>
              <textarea
                value={output}
                readOnly
                placeholder="Formatted JSON appears here…"
                className="textarea min-h-[16rem] flex-1 border-cosmic/30 bg-cosmic-softer font-mono text-[0.82rem] leading-relaxed"
                spellCheck={false}
                data-testid="json-output"
                aria-live="polite"
              />
              <p className="mt-1.5 text-[0.72rem] text-ink-3">
                {output ? `${formatBytes(outputBytes)}${outputBytes !== inputBytes ? ` · ${outputBytes < inputBytes ? "saved" : "added"} ${formatBytes(Math.abs(outputBytes - inputBytes))}` : ""}` : "—"}
              </p>
            </div>
          </div>

          {error ? (
            <Notice tone="error">
              <strong>Invalid JSON.</strong> {error.message}
              {error.line !== null && error.column !== null ? (
                <>
                  {" "}
                  at <span className="font-mono font-semibold">line {error.line}, column {error.column}</span>.
                </>
              ) : null}
            </Notice>
          ) : null}
          {status === "valid" && lastRan ? <Notice tone="success">{lastRan}</Notice> : null}
        </div>
      </div>

      {parsed?.ok ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="tree-heading">
            <h2 id="tree-heading" className="flex items-center gap-2 text-sm font-bold text-ink">
              <FileJson size={15} className="text-cosmic" aria-hidden="true" /> Structure explorer
            </h2>
            <div className="mt-2.5 max-h-72 overflow-auto rounded-xl border border-line bg-surface p-3" data-testid="json-tree">
              <JsonTree value={parsed.value} />
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="text-sm font-bold text-ink">Quick summary</h2>
            <dl className="mt-2.5 space-y-2 text-[0.82rem]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-3">Top-level type</dt>
                <dd className="font-mono font-semibold text-ink">
                  {Array.isArray(parsed.value) ? `array[${parsed.value.length}]` : parsed.value === null ? "null" : typeof parsed.value}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-3">Top-level keys</dt>
                <dd className="font-mono font-semibold text-ink">
                  {parsed.value && typeof parsed.value === "object" && !Array.isArray(parsed.value)
                    ? Object.keys(parsed.value as Record<string, unknown>).length
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-3">Minified size</dt>
                <dd className="font-mono font-semibold text-ink">{formatBytes(formatJsonValue(parsed.value).length)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[0.74rem] leading-relaxed text-ink-3">
              Duplicate keys are kept as parsed by your browser (the last one wins). Numbers beyond ±2^53 lose precision
              in JavaScript, just like in most apps.
            </p>
          </section>
        </div>
      ) : null}
    </div>
  );
}
