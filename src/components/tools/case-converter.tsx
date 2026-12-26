"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CaseSensitive, Download, Eraser, Wand2 } from "lucide-react";
import { CopyButton } from "@/components/tools/ui";
import { CASE_STYLES, convertCase, splitWords, type CaseStyleId } from "@/lib/text";
import { cn, downloadText } from "@/lib/utils";

export function CaseConverter() {
  const [input, setInput] = useState("");
  const [style, setStyle] = useState<CaseStyleId>("title");
  const [stats, setStats] = useState({ words: 0, characters: 0 });
  const [lastAction, setLastAction] = useState<string>("");

  const output = useMemo(() => convertCase(input, style), [input, style]);
  const changed = output !== input && input.length > 0;

  function applyToInput() {
    if (!output) return;
    setInput(output);
    setLastAction(`Applied ${CASE_STYLES.find((entry) => entry.id === style)?.label ?? style} to the input.`);
  }

  function transformAndCount(nextStyle: CaseStyleId) {
    setStyle(nextStyle);
    const next = convertCase(input, nextStyle);
    setStats({ words: splitWords(next).length, characters: next.length });
    setLastAction("");
  }

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <CaseSensitive size={17} className="text-cosmic" aria-hidden="true" /> Case Converter
          </div>
          <div className="flex items-center gap-1.5">
            <CopyButton text={output} label="Copy result" testId="case-copy" />
            <button
              type="button"
              onClick={() => downloadText(output, `toolarium-${style}.txt`)}
              disabled={!output}
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} aria-hidden="true" /> .txt
            </button>
          </div>
        </div>

        <div className="workspace-body space-y-4">
          <div>
            <span className="label">Choose a case style</span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3" role="group" aria-label="Case styles">
              {CASE_STYLES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => transformAndCount(entry.id)}
                  className={cn(
                    "flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors",
                    style === entry.id
                      ? "border-cosmic bg-cosmic-softer shadow-[0_0_0_1px_var(--cosmic)]"
                      : "border-line bg-surface-2 hover:border-cosmic/45",
                  )}
                  aria-pressed={style === entry.id}
                  data-testid={`case-style-${entry.id}`}
                >
                  <span className={cn("text-[0.82rem] font-bold", style === entry.id ? "text-cosmic-ink" : "text-ink")}>{entry.label}</span>
                  <span className="truncate font-mono text-[0.68rem] text-ink-3">{entry.example}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-stretch">
            <div className="flex min-h-[15rem] flex-col">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="case-input" className="text-xs font-bold text-ink">
                  Input
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setInput("");
                    setLastAction("");
                  }}
                  disabled={!input}
                  className="btn btn-ghost btn-sm !h-7 !px-2 !text-[0.72rem]"
                >
                  <Eraser size={13} aria-hidden="true" /> Clear
                </button>
              </div>
              <textarea
                id="case-input"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setLastAction("");
                }}
                placeholder="Type or paste text here…"
                className="textarea min-h-[12rem] flex-1 font-mono text-[0.86rem] leading-relaxed"
                spellCheck={false}
                data-testid="case-input"
              />
            </div>

            <div className="hidden items-center justify-center lg:flex">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-cosmic-soft text-cosmic-ink" aria-hidden="true">
                <ArrowRight size={16} />
              </span>
            </div>

            <div className="flex min-h-[15rem] flex-col">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink">
                  Result · {CASE_STYLES.find((entry) => entry.id === style)?.label}
                </span>
                <button
                  type="button"
                  onClick={applyToInput}
                  disabled={!changed}
                  className="btn btn-ghost btn-sm !h-7 !px-2 !text-[0.72rem]"
                  data-testid="case-use-result"
                >
                  <Wand2 size={13} aria-hidden="true" /> Use as input
                </button>
              </div>
              <textarea
                value={output}
                readOnly
                placeholder="Converted text will appear here…"
                className="textarea min-h-[12rem] flex-1 border-cosmic/35 bg-cosmic-softer font-mono text-[0.86rem] leading-relaxed"
                spellCheck={false}
                data-testid="case-output"
                aria-live="polite"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-[0.78rem] text-ink-2">
            <span>
              <strong className="text-ink">{input.length.toLocaleString()}</strong> characters in
            </span>
            <span>
              <strong className="text-ink">{output.length.toLocaleString()}</strong> characters out
            </span>
            <span>
              <strong className="text-ink">{splitWords(input).length.toLocaleString()}</strong> words
            </span>
            {lastAction ? <span className="text-cosmic-ink">{lastAction}</span> : null}
            {stats.words > 0 && !lastAction ? <span className="sr-only">{stats.words} words, {stats.characters} characters</span> : null}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
        <p className="text-xs font-bold text-ink-2">How the programming styles split words</p>
        <p className="mt-1.5 text-[0.8rem] leading-relaxed text-ink-3">
          camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE split on spaces, punctuation and existing
          camelCase boundaries — including acronyms. Try{" "}
          <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[0.74rem] text-ink">HTTPServer response_code</span>{" "}
          and switch between styles.
        </p>
      </div>
    </div>
  );
}
