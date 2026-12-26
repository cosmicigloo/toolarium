"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Contrast,
  Copy as CopyIcon,
  Download,
  ImagePlus,
  Pipette,
  Palette,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { Notice } from "@/components/tools/ui";
import {
  buildPalette,
  contrastRatio,
  extractPaletteFromPixels,
  formatHsl,
  formatRgb,
  hexToRgb,
  parseColorInput,
  rateContrast,
  rgbToHex,
  rgbToHsl,
} from "@/lib/color";
import { decodeImageFile } from "@/lib/image";
import { cn, copyToClipboard, downloadText, errorMessage, isImageFile } from "@/lib/utils";

const START_COLOR = "#6B4BFF";
const RECENT_KEY = "toolarium:recent-colors";

function normalizeHex(value: string): string | null {
  const rgb = parseColorInput(value);
  return rgb ? rgbToHex(rgb) : null;
}

function ContrastBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-bold",
        ok ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger",
      )}
    >
      {ok ? <Check size={11} aria-hidden="true" /> : null}
      {label} {ok ? "Pass" : "Fail"}
    </span>
  );
}

export function ColorPicker() {
  const [hex, setHex] = useState(START_COLOR);
  const [hexInput, setHexInput] = useState(START_COLOR);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const stored = window.localStorage.getItem(RECENT_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as unknown;
        if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string").slice(0, 12);
      }
    } catch {
      // Ignore storage failures.
    }
    return [];
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [eyeDropperSupported] = useState(() => typeof window !== "undefined" && "EyeDropper" in window);
  const [eyedropperError, setEyedropperError] = useState<string | null>(null);

  // Image palette state
  const [palette, setPalette] = useState<string[]>([]);
  const [paletteBusy, setPaletteBusy] = useState(false);
  const [paletteError, setPaletteError] = useState<string | null>(null);
  const [paletteImageName, setPaletteImageName] = useState("");
  const [palettePreview, setPalettePreview] = useState<string | null>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const rgb = hexToRgb(hex) ?? { r: 107, g: 75, b: 255 };
  const hsl = rgbToHsl(rgb);
  const paletteSwatches = buildPalette(hex);

  const whiteContrast = contrastRatio(rgb, "#FFFFFF");
  const blackContrast = contrastRatio(rgb, "#000000");
  const whiteRating = rateContrast(whiteContrast);
  const blackRating = rateContrast(blackContrast);

  function remember(color: string, persist = true) {
    setRecent((current) => {
      const next = [color, ...current.filter((item) => item !== color)].slice(0, 12);
      if (persist) {
        try {
          window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        } catch {
          // Ignore.
        }
      }
      return next;
    });
  }

  function applyColor(value: string, persist = true) {
    const normalized = normalizeHex(value);
    if (!normalized) return false;
    setHex(normalized);
    setHexInput(normalized);
    setEyedropperError(null);
    remember(normalized, persist);
    return true;
  }

  function commitHexInput() {
    const normalized = normalizeHex(hexInput);
    if (normalized) applyColor(normalized);
    else setHexInput(hex);
  }

  async function pickFromScreen() {
    const EyeDropperCtor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropperCtor) return;
    try {
      const result = await new EyeDropperCtor().open();
      applyColor(result.sRGBHex);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setEyedropperError("The eyedropper couldn’t read a color from that spot.");
      }
    }
  }

  async function copyValue(key: string, value: string) {
    const ok = await copyToClipboard(value);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1400);
  }

  async function handlePaletteImage(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isImageFile(file)) {
      setPaletteError("Please choose an image file.");
      return;
    }
    setPaletteBusy(true);
    setPaletteError(null);
    try {
      const decoded = await decodeImageFile(file);
      const scale = Math.min(1, 240 / Math.max(decoded.width, decoded.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Your browser could not read image pixels.");
      ctx.drawImage(decoded.canvas, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = extractPaletteFromPixels(data, 6);
      if (colors.length === 0) throw new Error("No opaque colors were found in that image.");
      setPalette(colors);
      setPaletteImageName(file.name);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const url = URL.createObjectURL(file);
      previewUrlRef.current = url;
      setPalettePreview(url);
    } catch (err) {
      setPaletteError(errorMessage(err, "Colors could not be extracted from that image."));
    } finally {
      setPaletteBusy(false);
    }
  }

  function downloadPalette() {
    const lines = [
      `Toolarium palette — base ${hex}`,
      "",
      ...paletteSwatches.map((swatch) => `${swatch.name}: ${swatch.hex}`),
    ];
    downloadText(lines.join("\n"), `toolarium-palette-${hex.slice(1).toLowerCase()}.txt`);
  }

  const formats: Array<{ key: string; label: string; value: string }> = [
    { key: "hex", label: "HEX", value: hex },
    { key: "rgb", label: "RGB", value: formatRgb(rgb) },
    { key: "hsl", label: "HSL", value: formatHsl(hsl) },
    { key: "hsl-css", label: "HSL values", value: `${hsl.h}, ${hsl.s}%, ${hsl.l}%` },
    { key: "rgb-values", label: "RGB values", value: `${rgb.r}, ${rgb.g}, ${rgb.b}` },
  ];

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Palette size={17} className="text-cosmic" aria-hidden="true" /> Color Picker &amp; Palette
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const random = `#${Array.from({ length: 3 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("")}`;
                applyColor(random);
              }}
              className="btn btn-secondary btn-sm"
              data-testid="color-random"
            >
              <Shuffle size={14} aria-hidden="true" /> Random
            </button>
            <button type="button" onClick={() => applyColor(START_COLOR)} className="btn btn-ghost btn-sm">
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>
        </div>

        <div className="workspace-body space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
            {/* Big preview + picker */}
            <div
              className="relative flex min-h-[13rem] flex-col justify-end overflow-hidden rounded-2xl border border-line p-4 shadow-[var(--shadow-sm)]"
              style={{ background: hex }}
              data-testid="color-preview"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="rounded-xl bg-black/35 px-3 py-2 backdrop-blur-sm">
                  <p className="font-mono text-2xl font-extrabold tracking-tight text-white" data-testid="color-hex-label">
                    {hex}
                  </p>
                  <p className="font-mono text-[0.74rem] text-white/80">
                    {formatRgb(rgb)} · {formatHsl(hsl)}
                  </p>
                </div>
                <span
                  className="rounded-xl px-3 py-2 text-sm font-bold shadow-sm"
                  style={{ background: whiteContrast >= blackContrast ? "#FFFFFF" : "#000000", color: whiteContrast >= blackContrast ? "#111827" : "#FFFFFF" }}
                >
                  Sample text
                </span>
              </div>
            </div>

            {/* Picker controls */}
            <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface-2 p-3.5">
              <div>
                <label htmlFor="color-native" className="label">
                  Pick a color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="color-native"
                    type="color"
                    value={hex}
                    onChange={(event) => applyColor(event.target.value)}
                    className="h-11 w-16 cursor-pointer rounded-xl border border-line-strong bg-surface p-1"
                    data-testid="color-native"
                  />
                  <button
                    type="button"
                    onClick={commitHexInput}
                    className="btn btn-secondary btn-sm flex-1"
                  >
                    Apply hex
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="color-hex-input" className="label">
                  Hex code
                </label>
                <input
                  id="color-hex-input"
                  value={hexInput}
                  onChange={(event) => {
                    const value = event.target.value;
                    setHexInput(value);
                    const normalized = normalizeHex(value);
                    if (normalized && value.replace("#", "").length === 6) applyColor(normalized);
                  }}
                  onBlur={commitHexInput}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commitHexInput();
                  }}
                  placeholder="#6B4BFF"
                  className="input input-sm font-mono uppercase"
                  spellCheck={false}
                  maxLength={30}
                  data-testid="color-hex-input"
                />
              </div>
              {eyeDropperSupported ? (
                <button type="button" onClick={pickFromScreen} className="btn btn-cosmic btn-sm w-full" data-testid="color-eyedropper">
                  <Pipette size={14} aria-hidden="true" /> Pick from screen
                </button>
              ) : (
                <p className="rounded-lg border border-line bg-surface px-2.5 py-2 text-[0.72rem] leading-relaxed text-ink-3">
                  Tip: the eyedropper works in Chromium browsers. Elsewhere, use your OS color picker or paste any hex,
                  RGB or HSL value above.
                </p>
              )}
              {eyedropperError ? <p className="text-[0.72rem] font-medium text-danger">{eyedropperError}</p> : null}

              <div className="mt-auto grid grid-cols-3 gap-1.5">
                <div>
                  <label htmlFor="color-r" className="label !text-[0.65rem]">
                    R {rgb.r}
                  </label>
                  <input
                    id="color-r"
                    type="range"
                    min={0}
                    max={255}
                    value={rgb.r}
                    onChange={(event) => applyColor(rgbToHex({ ...rgb, r: Number(event.target.value) }))}
                    className="range"
                    style={{ accentColor: "#ef4444" }}
                  />
                </div>
                <div>
                  <label htmlFor="color-g" className="label !text-[0.65rem]">
                    G {rgb.g}
                  </label>
                  <input
                    id="color-g"
                    type="range"
                    min={0}
                    max={255}
                    value={rgb.g}
                    onChange={(event) => applyColor(rgbToHex({ ...rgb, g: Number(event.target.value) }))}
                    className="range"
                  />
                </div>
                <div>
                  <label htmlFor="color-b" className="label !text-[0.65rem]">
                    B {rgb.b}
                  </label>
                  <input
                    id="color-b"
                    type="range"
                    min={0}
                    max={255}
                    value={rgb.b}
                    onChange={(event) => applyColor(rgbToHex({ ...rgb, b: Number(event.target.value) }))}
                    className="range"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Formats */}
          <div>
            <span className="label">Copy color values</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {formats.map((format) => (
                <button
                  key={format.key}
                  type="button"
                  onClick={() => copyValue(format.key, format.value)}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-cosmic/45"
                  data-testid={`color-format-${format.key}`}
                >
                  <span className="min-w-0">
                    <span className="block text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-3">{format.label}</span>
                    <span className="block truncate font-mono text-[0.84rem] font-semibold text-ink">{format.value}</span>
                  </span>
                  {copiedKey === format.key ? (
                    <Check size={15} className="shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <CopyIcon size={14} className="shrink-0 text-ink-3 transition-colors group-hover:text-cosmic" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Contrast */}
          <div className="rounded-2xl border border-line bg-surface-2 p-3.5" data-testid="color-contrast">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Contrast size={15} className="text-cosmic" aria-hidden="true" /> Contrast &amp; accessibility (WCAG)
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                { label: "White text on this color", bg: hex, fg: "#FFFFFF", ratio: whiteContrast, rating: whiteRating },
                { label: "Black text on this color", bg: hex, fg: "#000000", ratio: blackContrast, rating: blackRating },
              ].map((entry) => (
                <div key={entry.label} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <div className="px-3.5 py-3.5 text-center" style={{ background: entry.bg, color: entry.fg }}>
                    <p className="text-base font-extrabold">The quick brown fox</p>
                    <p className="text-[0.78rem]">jumps over the lazy dog · 14px body text</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div>
                      <p className="text-[0.78rem] font-bold text-ink">{entry.label}</p>
                      <p className="font-mono text-[0.78rem] text-ink-2">{entry.ratio.toFixed(2)} : 1</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <ContrastBadge ok={entry.rating.aaNormal} label="AA" />
                      <ContrastBadge ok={entry.rating.aaaNormal} label="AAA" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[0.76rem] leading-relaxed text-ink-3">
              WCAG AA needs 4.5:1 for normal text (3:1 for large text); AAA needs 7:1. For reliable readability, aim for
              the highest ratio on the text you use most.
            </p>
          </div>
        </div>
      </div>

      {/* Shades & harmonies */}
      <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="palette-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="palette-heading" className="text-sm font-bold text-ink">
            Shades &amp; harmonies
          </h2>
          <button type="button" onClick={downloadPalette} className="btn btn-secondary btn-sm">
            <Download size={14} aria-hidden="true" /> Download palette
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5" data-testid="color-palette">
          {paletteSwatches.map((swatch) => {
            const swatchRgb = hexToRgb(swatch.hex) ?? rgb;
            const useDarkText = contrastRatio(swatchRgb, "#111827") >= contrastRatio(swatchRgb, "#FFFFFF");
            return (
              <button
                key={swatch.name}
                type="button"
                onClick={() => copyValue(swatch.hex, swatch.hex)}
                className="group overflow-hidden rounded-xl border border-line bg-surface text-left transition-transform hover:-translate-y-0.5"
                title={`Copy ${swatch.hex}`}
                data-testid={`palette-swatch-${swatch.hex.slice(1)}`}
              >
                <span
                  className="flex h-20 items-end justify-between px-2.5 py-2 text-[0.68rem] font-bold"
                  style={{ background: swatch.hex, color: useDarkText ? "#111827" : "#FFFFFF" }}
                >
                  <span className="opacity-80">{swatch.name}</span>
                  {copiedKey === swatch.hex ? <Check size={13} aria-hidden="true" /> : null}
                </span>
                <span className="block px-2.5 py-2 font-mono text-[0.78rem] font-semibold text-ink">{swatch.hex}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Palette from an image */}
      <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="image-palette-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="image-palette-heading" className="flex items-center gap-2 text-sm font-bold text-ink">
              <ImagePlus size={15} className="text-cosmic" aria-hidden="true" /> Extract a palette from an image
            </h2>
            <p className="mt-0.5 text-[0.78rem] text-ink-3">Upload a photo or screenshot to pull its dominant colors. Processed locally.</p>
          </div>
          <label htmlFor="palette-file" className="btn btn-cosmic btn-sm cursor-pointer">
            {paletteBusy ? "Reading…" : "Choose image"}
          </label>
          <input
            ref={paletteInputRef}
            id="palette-file"
            type="file"
            accept="image/*,.heic,.heif"
            className="sr-only"
            onChange={(event) => {
              void handlePaletteImage(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
            data-testid="palette-file-input"
          />
        </div>

        {paletteError ? (
          <div className="mt-3">
            <Notice tone="error">{paletteError}</Notice>
          </div>
        ) : null}

        {palette.length > 0 ? (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start" data-testid="image-palette-result">
            {palettePreview ? (
              <div className="checker-bg w-full shrink-0 overflow-hidden rounded-xl border border-line sm:w-40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={palettePreview} alt={`Source: ${paletteImageName}`} className="h-28 w-full object-cover sm:h-28" />
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="mb-2 truncate text-[0.78rem] font-semibold text-ink-2" title={paletteImageName}>
                Dominant colors from {paletteImageName}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {palette.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      applyColor(color);
                      copyValue(`img-${color}`, color);
                    }}
                    className="overflow-hidden rounded-lg border border-line bg-surface text-left transition-transform hover:-translate-y-0.5"
                    title={`Use ${color} as the base color`}
                    data-testid={`image-swatch-${color.slice(1)}`}
                  >
                    <span className="block h-12" style={{ background: color }} />
                    <span className="block px-1.5 py-1.5 text-center font-mono text-[0.68rem] font-semibold text-ink">{color}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[0.74rem] text-ink-3">
                Click a swatch to make it the base color (and copy its hex). PNG, JPG, WebP and HEIC images work.
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {recent.length > 0 ? (
        <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="recent-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="recent-heading" className="text-sm font-bold text-ink">
              Recent colors
            </h2>
            <button
              type="button"
              onClick={() => {
                setRecent([]);
                try {
                  window.localStorage.removeItem(RECENT_KEY);
                } catch {
                  // Ignore.
                }
              }}
              className="btn btn-ghost btn-sm !h-7 !px-2 !text-[0.72rem]"
            >
              Clear history
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2" data-testid="color-recent">
            {recent.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => applyColor(color)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[0.74rem] font-semibold transition-colors",
                  color === hex ? "border-cosmic bg-cosmic-softer text-cosmic-ink" : "border-line bg-surface text-ink-2 hover:border-cosmic/45",
                )}
                title={`Use ${color}`}
              >
                <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: color }} />
                <span className="font-mono">{color}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[0.72rem] text-ink-3">Saved only in this browser’s local storage.</p>
        </section>
      ) : null}

    </div>
  );
}
