"use client";

import { useMemo, useState } from "react";
import { Dices, KeyRound, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { CopyButton, Notice } from "@/components/tools/ui";
import {
  DEFAULT_PASSPHRASE_OPTIONS,
  DEFAULT_PASSWORD_OPTIONS,
  generatePassphrase,
  generatePassword,
  passphraseEntropyBits,
  passwordEntropyBits,
  strengthFromEntropy,
  type PassphraseOptions,
  type PasswordOptions,
} from "@/lib/password";
import { cn } from "@/lib/utils";

function StrengthMeter({ bits }: { bits: number }) {
  const info = strengthFromEntropy(bits);
  const barColor =
    info.tone === "danger"
      ? "bg-danger"
      : info.tone === "warning"
        ? "bg-warning"
        : info.tone === "cosmic"
          ? "bg-cosmic"
          : "bg-success";
  const textColor =
    info.tone === "danger"
      ? "text-danger"
      : info.tone === "warning"
        ? "text-warning-ink"
        : info.tone === "cosmic"
          ? "text-cosmic-ink"
          : "text-success-ink";
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-3.5" data-testid="password-strength">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-ink">
          Strength: <span className={textColor}>{info.label}</span>
        </p>
        <p className="font-mono text-xs font-semibold text-ink-3">{Math.round(bits)} bits of entropy</p>
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full rounded-full transition-[width] duration-300", barColor)} style={{ width: `${info.percent}%` }} />
      </div>
      <p className="mt-2 text-[0.78rem] text-ink-2">{info.description}</p>
    </div>
  );
}

function PasswordGenerator({ onGenerated }: { onGenerated?: (value: string) => void }) {
  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [password, setPassword] = useState(() => {
    try {
      return generatePassword(DEFAULT_PASSWORD_OPTIONS);
    } catch {
      return "";
    }
  });
  const [error, setError] = useState<string | null>(null);

  function regenerate(next: PasswordOptions) {
    try {
      const value = generatePassword(next);
      setPassword(value);
      setError(null);
      onGenerated?.(value);
    } catch (err) {
      setPassword("");
      setError(err instanceof Error ? err.message : "Could not generate a password.");
    }
  }

  function applyOptions(next: PasswordOptions) {
    setOptions(next);
    regenerate(next);
  }

  const bits = passwordEntropyBits(options);
  const enabledTypes = [options.lowercase, options.uppercase, options.numbers, options.symbols].filter(Boolean).length;

  function toggle(key: "lowercase" | "uppercase" | "numbers" | "symbols") {
    const next = { ...options, [key]: !options[key] };
    const stillOne = [next.lowercase, next.uppercase, next.numbers, next.symbols].filter(Boolean).length > 0;
    if (stillOne) applyOptions(next);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-cosmic/35 bg-cosmic-softer p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-cosmic-ink">Your password</p>
          <button type="button" onClick={() => regenerate(options)} className="btn btn-ghost btn-sm" data-testid="password-regenerate-icon" aria-label="Generate a new password">
            <RefreshCw size={14} aria-hidden="true" /> New
          </button>
        </div>
        <p
          className="mt-2 min-h-[3.1rem] select-all break-all rounded-xl border border-line bg-surface px-3.5 py-3 font-mono text-[1.05rem] font-semibold leading-relaxed text-ink sm:text-[1.2rem]"
          data-testid="password-output"
          aria-live="polite"
        >
          {password || "—"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CopyButton text={password} label="Copy password" testId="password-copy" />
          <button type="button" onClick={() => regenerate(options)} className="btn btn-secondary btn-sm" data-testid="password-regenerate">
            <Dices size={14} aria-hidden="true" /> Generate new
          </button>
        </div>
        {error ? (
          <div className="mt-3">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : null}
      </div>

      <StrengthMeter bits={bits} />

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5 sm:p-4">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="password-length" className="text-sm font-bold text-ink">
            Password length
          </label>
          <span className="rounded-lg bg-cosmic-soft px-2 py-0.5 font-mono text-sm font-bold text-cosmic-ink">{options.length}</span>
        </div>
        <input
          id="password-length"
          type="range"
          min={8}
          max={64}
          step={1}
          value={options.length}
          onChange={(event) => applyOptions({ ...options, length: Number(event.target.value) })}
          className="range mt-2.5"
          data-testid="password-length"
        />
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {[12, 16, 20, 24, 32, 48].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => applyOptions({ ...options, length: value })}
              className={cn("chip !px-2.5 !py-1 !text-[0.74rem]", options.length === value ? "chip-active" : "")}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {(
            [
              { key: "lowercase", label: "Lowercase", hint: "a–z" },
              { key: "uppercase", label: "Uppercase", hint: "A–Z" },
              { key: "numbers", label: "Numbers", hint: "0–9" },
              { key: "symbols", label: "Symbols", hint: "!@#$…" },
            ] as const
          ).map((item) => {
            const active = options[item.key];
            const onlyOne = active && enabledTypes === 1;
            return (
              <label
                key={item.key}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors",
                  active ? "border-cosmic/50 bg-cosmic-softer text-ink" : "border-line bg-surface text-ink-2",
                  onlyOne ? "cursor-not-allowed opacity-80" : "",
                )}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active}
                    disabled={onlyOne}
                    onChange={() => toggle(item.key)}
                    className="checkbox"
                    data-testid={`password-${item.key}`}
                  />
                  {item.label}
                </span>
                <span className="font-mono text-[0.72rem] text-ink-3">{item.hint}</span>
              </label>
            );
          })}
        </div>

        <label className="check-row mt-3">
          <input
            type="checkbox"
            checked={options.excludeAmbiguous}
            onChange={(event) => applyOptions({ ...options, excludeAmbiguous: event.target.checked })}
            className="checkbox"
          />
          Exclude ambiguous characters (I, l, 1, O, 0, o)
        </label>
      </div>
    </div>
  );
}

function PassphraseGenerator() {
  const [options, setOptions] = useState<PassphraseOptions>(DEFAULT_PASSPHRASE_OPTIONS);
  const [passphrase, setPassphrase] = useState(() => generatePassphrase(DEFAULT_PASSPHRASE_OPTIONS));

  function regenerate(next: PassphraseOptions) {
    setPassphrase(generatePassphrase(next));
  }

  function applyOptions(next: PassphraseOptions) {
    setOptions(next);
    regenerate(next);
  }

  const bits = passphraseEntropyBits(options);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-cosmic/35 bg-cosmic-softer p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-cosmic-ink">Your passphrase</p>
          <button type="button" onClick={() => regenerate(options)} className="btn btn-ghost btn-sm" aria-label="Generate a new passphrase">
            <RefreshCw size={14} aria-hidden="true" /> New
          </button>
        </div>
        <p
          className="mt-2 min-h-[3.1rem] select-all break-words rounded-xl border border-line bg-surface px-3.5 py-3 font-mono text-[1.05rem] font-semibold leading-relaxed text-ink sm:text-[1.2rem]"
          data-testid="passphrase-output"
          aria-live="polite"
        >
          {passphrase}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CopyButton text={passphrase} label="Copy passphrase" />
          <button type="button" onClick={() => regenerate(options)} className="btn btn-secondary btn-sm">
            <Dices size={14} aria-hidden="true" /> Generate new
          </button>
        </div>
      </div>

      <StrengthMeter bits={bits} />

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5 sm:p-4">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="passphrase-words" className="text-sm font-bold text-ink">
            Number of words
          </label>
          <span className="rounded-lg bg-cosmic-soft px-2 py-0.5 font-mono text-sm font-bold text-cosmic-ink">{options.wordCount}</span>
        </div>
        <input
          id="passphrase-words"
          type="range"
          min={3}
          max={10}
          step={1}
          value={options.wordCount}
          onChange={(event) => applyOptions({ ...options, wordCount: Number(event.target.value) })}
          className="range mt-2.5"
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <span className="label">Separator</span>
            <div className="segmented w-full" role="group" aria-label="Word separator">
              {[
                { value: "-", label: "Hyphen  -" },
                { value: " ", label: "Space" },
                { value: ".", label: "Dot  ." },
                { value: "_", label: "Underscore  _" },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => applyOptions({ ...options, separator: item.value })}
                  className={cn("segmented-btn flex-1 !px-2 !text-[0.74rem]", options.separator === item.value ? "segmented-btn-active" : "")}
                  aria-pressed={options.separator === item.value}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="check-row">
              <input
                type="checkbox"
                checked={options.capitalize}
                onChange={(event) => applyOptions({ ...options, capitalize: event.target.checked })}
                className="checkbox"
              />
              Capitalize each word
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={options.includeNumber}
                onChange={(event) => applyOptions({ ...options, includeNumber: event.target.checked })}
                className="checkbox"
              />
              Add a random two-digit number
            </label>
          </div>
        </div>
        <p className="mt-3 text-[0.78rem] leading-relaxed text-ink-3">
          Passphrases combine random words from a built-in list of 250+ common words. They’re easier to remember and type,
          while still being hard to guess when you use 4+ words.
        </p>
      </div>
    </div>
  );
}

export function PasswordGeneratorTool() {
  const [mode, setMode] = useState<"password" | "passphrase">("password");
  const [history, setHistory] = useState<Array<{ id: number; value: string }>>([]);
  const [quickLength, setQuickLength] = useState(20);
  const [quickSymbols, setQuickSymbols] = useState(true);

  // A tiny local-only history is handy when generating several passwords in a row.
  function remember(value: string) {
    setHistory((current) => [{ id: Date.now() + Math.random(), value }, ...current].slice(0, 5));
  }

  function makeQuick(length: number, symbols: boolean) {
    try {
      remember(generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length, symbols }));
    } catch {
      // Ignore.
    }
  }

  const modeDescription = useMemo(
    () =>
      mode === "password"
        ? "Random characters from the options you pick. Generated locally with your browser’s secure crypto generator."
        : "Random words joined together — easier to type on phones and TVs.",
    [mode],
  );

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <KeyRound size={17} className="text-cosmic" aria-hidden="true" /> Password Generator
          </div>
          <div className="tool-tabs" role="tablist" aria-label="Generator mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "password"}
              onClick={() => setMode("password")}
              className={cn("tool-tab", mode === "password" ? "tool-tab-active" : "")}
              data-testid="password-mode-password"
            >
              Random password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "passphrase"}
              onClick={() => setMode("passphrase")}
              className={cn("tool-tab", mode === "passphrase" ? "tool-tab-active" : "")}
              data-testid="password-mode-passphrase"
            >
              Passphrase
            </button>
          </div>
        </div>
        <div className="workspace-body">
          <p className="mb-4 flex items-start gap-2 text-[0.82rem] leading-relaxed text-ink-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
            {modeDescription} Nothing is sent over the network, saved, or logged.
          </p>
          {mode === "password" ? <PasswordGenerator onGenerated={remember} /> : <PassphraseGenerator />}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-2">
            <Sparkles size={14} className="text-cosmic" aria-hidden="true" /> Quick picks
          </p>
          <div className="flex items-center gap-2 text-[0.74rem] text-ink-3">
            <label className="flex items-center gap-1.5">
              Length
              <select
                value={quickLength}
                onChange={(event) => {
                  const nextLength = Number(event.target.value);
                  setQuickLength(nextLength);
                  makeQuick(nextLength, quickSymbols);
                }}
                className="select !h-7 !w-auto !px-2 !text-[0.74rem]"
                aria-label="Quick pick length"
              >
                {[12, 16, 20, 24, 32].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={quickSymbols}
                onChange={(event) => {
                  const nextSymbols = event.target.checked;
                  setQuickSymbols(nextSymbols);
                  makeQuick(quickLength, nextSymbols);
                }}
                className="checkbox !h-4 !w-4"
              />
              Symbols
            </label>
          </div>
        </div>
        {history.length > 0 ? (
          <ul className="mt-2.5 space-y-1.5" data-testid="password-history">
            {history.map((entry) => (
              <li key={entry.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <span className="min-w-0 flex-1 truncate font-mono text-[0.8rem] text-ink-2">{entry.value}</span>
                <CopyButton text={entry.value} label="Copy" className="!h-7 !px-2 !text-[0.72rem]" />
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-2 text-[0.72rem] text-ink-3">Quick picks stay only in this tab’s memory and disappear when you close or refresh the page.</p>
      </div>
    </div>
  );
}
