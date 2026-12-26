export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hexToRgb(input: string): Rgb | null {
  let hex = input.trim().replace(/^#/, "");
  if (hex.length === 3 || hex.length === 4) {
    hex = hex
      .slice(0, 3)
      .split("")
      .map((char) => char + char)
      .join("");
  } else if (hex.length === 8) {
    hex = hex.slice(0, 6);
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (value: number) => clampChannel(value).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hue < 60) [rn, gn, bn] = [c, x, 0];
  else if (hue < 120) [rn, gn, bn] = [x, c, 0];
  else if (hue < 180) [rn, gn, bn] = [0, c, x];
  else if (hue < 240) [rn, gn, bn] = [0, x, c];
  else if (hue < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function formatRgb(rgb: Rgb): string {
  return `rgb(${clampChannel(rgb.r)}, ${clampChannel(rgb.g)}, ${clampChannel(rgb.b)})`;
}

export function formatHsl(hsl: Hsl): string {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
}

export function parseColorInput(input: string): Rgb | null {
  const value = input.trim();
  const hex = hexToRgb(value);
  if (hex) return hex;
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i.exec(value);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if ([r, g, b].every((n) => Number.isFinite(n) && n >= 0 && n <= 255)) {
      return { r: clampChannel(r), g: clampChannel(g), b: clampChannel(b) };
    }
  }
  const hslMatch = /^hsla?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%/i.exec(value);
  if (hslMatch) {
    return hslToRgb({ h: Number(hslMatch[1]), s: Number(hslMatch[2]), l: Number(hslMatch[3]) });
  }
  return null;
}

function channelLuminance(channel: number): number {
  const value = clampChannel(channel) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  return 0.2126 * channelLuminance(rgb.r) + 0.7152 * channelLuminance(rgb.g) + 0.0722 * channelLuminance(rgb.b);
}

export function contrastRatio(colorA: Rgb | string, colorB: Rgb | string): number {
  const a = typeof colorA === "string" ? hexToRgb(colorA) ?? parseColorInput(colorA) : colorA;
  const b = typeof colorB === "string" ? hexToRgb(colorB) ?? parseColorInput(colorB) : colorB;
  if (!a || !b) return 0;
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ContrastRating = {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  label: string;
};

export function rateContrast(ratio: number): ContrastRating {
  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3;
  const aaaNormal = ratio >= 7;
  const aaaLarge = ratio >= 4.5;
  const label = aaaNormal ? "AAA" : aaNormal ? "AA" : aaLarge ? "AA Large" : "Fail";
  return { ratio, aaNormal, aaLarge, aaaNormal, aaaLarge, label };
}

export function mixRgb(a: Rgb, b: Rgb, amount: number): Rgb {
  const t = clamp(amount, 0, 1);
  return {
    r: clampChannel(a.r + (b.r - a.r) * t),
    g: clampChannel(a.g + (b.g - a.g) * t),
    b: clampChannel(a.b + (b.b - a.b) * t),
  };
}

export function rotateHue(rgb: Rgb, degrees: number, saturationShift = 0, lightnessShift = 0): Rgb {
  const hsl = rgbToHsl(rgb);
  return hslToRgb({
    h: hsl.h + degrees,
    s: clamp(hsl.s + saturationShift, 0, 100),
    l: clamp(hsl.l + lightnessShift, 0, 100),
  });
}

export type PaletteSwatch = { hex: string; name: string };

export function buildPalette(baseHex: string): PaletteSwatch[] {
  const base = hexToRgb(baseHex);
  if (!base) return [];
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const black: Rgb = { r: 0, g: 0, b: 0 };
  const swatches: Array<{ rgb: Rgb; name: string }> = [
    { rgb: mixRgb(base, white, 0.72), name: "Tint 72%" },
    { rgb: mixRgb(base, white, 0.42), name: "Tint 42%" },
    { rgb: base, name: "Base" },
    { rgb: mixRgb(base, black, 0.22), name: "Shade 22%" },
    { rgb: mixRgb(base, black, 0.48), name: "Shade 48%" },
    { rgb: rotateHue(base, 180, 0, 0), name: "Complement" },
    { rgb: rotateHue(base, -30, 0, 0), name: "Analogous −30°" },
    { rgb: rotateHue(base, 30, 0, 0), name: "Analogous +30°" },
    { rgb: rotateHue(base, 120, -8, 4), name: "Triad +120°" },
    { rgb: rotateHue(base, 150, 6, -4), name: "Split +150°" },
  ];
  return swatches.map((item) => ({ hex: rgbToHex(item.rgb), name: item.name }));
}

/** Extract dominant colors from RGBA pixel data by bucketing colors into 4-bit bins. */
export function extractPaletteFromPixels(data: Uint8ClampedArray | Uint8Array, count = 5): string[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  const pixelCount = Math.floor(data.length / 4);
  const step = Math.max(1, Math.floor(pixelCount / 60000));
  for (let pixel = 0; pixel < pixelCount; pixel += step) {
    const offset = pixel * 4;
    const a = data[offset + 3];
    if (a < 128) continue;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, count)
    .map((bucket) =>
      rgbToHex({
        r: bucket.r / bucket.count,
        g: bucket.g / bucket.count,
        b: bucket.b / bucket.count,
      }),
    );
}
