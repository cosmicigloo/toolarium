"use client";

import { useMemo, useState } from "react";
import { BarChart3, ClipboardPaste, Download, Eraser, FileText, Type } from "lucide-react";
import { CopyButton, StatCard } from "@/components/tools/ui";
import { countText, formatDuration, topKeywords } from "@/lib/text";
import { downloadText, formatNumber } from "@/lib/utils";

const SAMPLE = `Toolarium is a collection of simple browser tools that respect your privacy.

Everything runs on your device: no uploads, no accounts and no tracking. Paste or write your text here to see live counts for words, characters, sentences and reading time.

Try editing this sample, or clear it and paste your own text.`;

export function WordCounter() {
  const [text, setText] = useState("");

  const stats = useMemo(() => countText(text), [text]);
  const keywords = useMemo(() => topKeywords(text, 10), [text]);
  const keywordMax = keywords[0]?.count ?? 1;

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <FileText size={17} className="text-cosmic" aria-hidden="true" /> Word Counter
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setText(SAMPLE)} className="btn btn-secondary btn-sm">
              <ClipboardPaste size={14} aria-hidden="true" /> Load sample
            </button>
            <CopyButton text={text} label="Copy text" testId="word-copy" />
            <button
              type="button"
              onClick={() => downloadText(text, "toolarium-text.txt")}
              disabled={!text}
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} aria-hidden="true" /> .txt
            </button>
            <button type="button" onClick={() => setText("")} disabled={!text} className="btn btn-ghost btn-sm" data-testid="word-clear">
              <Eraser size={14} aria-hidden="true" /> Clear
            </button>
          </div>
        </div>

        <div className="workspace-body space-y-4">
          <div>
            <label htmlFor="word-input" className="sr-only">
              Text to analyse
            </label>
            <textarea
              id="word-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Start typing or paste your text here…"
              className="textarea min-h-[17rem] text-[0.96rem] leading-relaxed"
              spellCheck={false}
              data-testid="word-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" data-testid="word-stats">
            <StatCard label="Words" value={formatNumber(stats.words)} testId="stat-words" />
            <StatCard label="Characters" value={formatNumber(stats.characters)} hint="with spaces" testId="stat-characters" />
            <StatCard label="Characters" value={formatNumber(stats.charactersNoSpaces)} hint="without spaces" />
            <StatCard label="Sentences" value={formatNumber(stats.sentences)} />
            <StatCard label="Paragraphs" value={formatNumber(stats.paragraphs)} />
            <StatCard label="Lines" value={formatNumber(stats.lines)} />
            <StatCard label="Reading time" value={formatDuration(stats.readingMinutes)} hint="200 words / min" testId="stat-reading" />
            <StatCard label="Speaking time" value={formatDuration(stats.speakingMinutes)} hint="130 words / min" />
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="keyword-heading">
          <h2 id="keyword-heading" className="flex items-center gap-2 text-sm font-bold text-ink">
            <BarChart3 size={15} className="text-cosmic" aria-hidden="true" /> Top keywords
          </h2>
          {keywords.length === 0 ? (
            <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-3">
              Add a few sentences and the most frequent meaningful words will show up here with their density.
            </p>
          ) : (
            <ul className="mt-3 space-y-2" data-testid="keyword-list">
              {keywords.map((item) => (
                <li key={item.word} className="flex items-center gap-2.5">
                  <span className="w-28 shrink-0 truncate text-[0.82rem] font-semibold text-ink" title={item.word}>
                    {item.word}
                  </span>
                  <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <span
                      className="block h-full rounded-full bg-cosmic"
                      style={{ width: `${Math.max(6, (item.count / keywordMax) * 100)}%` }}
                    />
                  </span>
                  <span className="w-16 shrink-0 text-right font-mono text-[0.72rem] text-ink-3">
                    {item.count}× · {item.density.toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="detail-heading">
          <h2 id="detail-heading" className="flex items-center gap-2 text-sm font-bold text-ink">
            <Type size={15} className="text-cosmic" aria-hidden="true" /> Extra details
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[0.82rem]">
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
              <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-ink-3">Avg. word length</dt>
              <dd className="mt-0.5 font-mono text-base font-bold text-ink">
                {stats.words > 0 ? (stats.charactersNoSpaces / stats.words).toFixed(1) : "0"} chars
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
              <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-ink-3">Avg. words / sentence</dt>
              <dd className="mt-0.5 font-mono text-base font-bold text-ink">
                {stats.sentences > 0 ? (stats.words / stats.sentences).toFixed(1) : "0"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
              <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-ink-3">Longest word</dt>
              <dd className="mt-0.5 truncate text-sm font-bold text-ink" title={stats.longestWord}>
                {stats.longestWord || "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
              <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-ink-3">Text size</dt>
              <dd className="mt-0.5 font-mono text-base font-bold text-ink">{new Blob([text]).size.toLocaleString()} bytes</dd>
            </div>
          </dl>
          <p className="mt-3 text-[0.76rem] leading-relaxed text-ink-3">
            Counts update as you type. Words are runs of letters and numbers (including contractions like “don’t”).
            Keyword density ignores common filler words.
          </p>
        </section>
      </div>
    </div>
  );
}
