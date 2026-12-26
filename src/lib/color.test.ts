import { describe, expect, it } from "vitest";
import {
  buildPalette,
  contrastRatio,
  extractPaletteFromPixels,
  formatHsl,
  formatRgb,
  hexToRgb,
  hslToRgb,
  mixRgb,
  parseColorInput,
  rateContrast,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  rotateHue,
  type Rgb,
} from "./color";

describe("color conversions", () => {
  it("parses hex colors in several forms", () => {
    expect(hexToRgb("#6B4BFF")).toEqual({ r: 107, g: 75, b: 255 });
    expect(hexToRgb("6b4bff")).toEqual({ r: 107, g: 75, b: 255 });
    expect(hexToRgb("#abc")).toEqual({ r: 170, g: 187, b: 204 });
    expect(hexToRgb("#abcd")).toEqual({ r: 170, g: 187, b: 204 });
    expect(hexToRgb("#11223344")).toEqual({ r: 17, g: 34, b: 51 });
    expect(hexToRgb("#12")).toBeNull();
    expect(hexToRgb("not-a-color")).toBeNull();
  });

  it("formats and clamps RGB values", () => {
    expect(rgbToHex({ r: 107, g: 75, b: 255 })).toBe("#6B4BFF");
    expect(rgbToHex({ r: 300, g: -20, b: 15.6 })).toBe("#FF0010");
    expect(formatRgb({ r: 300, g: -20, b: 15.6 })).toBe("rgb(255, 0, 16)");
    expect(formatHsl({ h: 250.6, s: 99.6, l: 64.6 })).toBe("hsl(251, 100%, 65%)");
  });

  it("converts RGB to HSL and back", () => {
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 });
    expect(rgbToHsl({ r: 0, g: 255, b: 0 })).toEqual({ h: 120, s: 100, l: 50 });
    expect(rgbToHsl({ r: 0, g: 0, b: 255 })).toEqual({ h: 240, s: 100, l: 50 });
    expect(rgbToHsl({ r: 255, g: 255, b: 255 })).toEqual({ h: 0, s: 0, l: 100 });
    expect(rgbToHsl({ r: 128, g: 128, b: 128 })).toEqual({ h: 0, s: 0, l: 50 });
    expect(rgbToHsl({ r: 107, g: 75, b: 255 })).toEqual({ h: 251, s: 100, l: 65 });

    expect(hslToRgb({ h: 0, s: 100, l: 50 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(hslToRgb({ h: 360, s: 100, l: 50 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(hslToRgb({ h: -120, s: 100, l: 50 })).toEqual({ r: 0, g: 0, b: 255 });
    expect(hslToRgb({ h: 120, s: 100, l: 25 })).toEqual({ r: 0, g: 128, b: 0 });
    expect(hslToRgb({ h: 0, s: 0, l: 100 })).toEqual({ r: 255, g: 255, b: 255 });

    const samples: Rgb[] = [
      { r: 107, g: 75, b: 255 },
      { r: 12, g: 200, b: 99 },
      { r: 240, g: 120, b: 30 },
      { r: 30, g: 30, b: 30 },
    ];
    for (const sample of samples) {
      const roundTrip = hslToRgb(rgbToHsl(sample));
      expect(Math.abs(roundTrip.r - sample.r)).toBeLessThanOrEqual(2);
      expect(Math.abs(roundTrip.g - sample.g)).toBeLessThanOrEqual(2);
      expect(Math.abs(roundTrip.b - sample.b)).toBeLessThanOrEqual(2);
    }
  });

  it("parses CSS-style color inputs", () => {
    expect(parseColorInput("#6b4bff")).toEqual({ r: 107, g: 75, b: 255 });
    expect(parseColorInput("rgb(107, 75, 255)")).toEqual({ r: 107, g: 75, b: 255 });
    expect(parseColorInput("rgba(107 75 255 / 50%)")).toEqual({ r: 107, g: 75, b: 255 });
    expect(parseColorInput("hsl(0, 100%, 50%)")).toEqual({ r: 255, g: 0, b: 0 });
    expect(parseColorInput("hsla(120deg 100% 25% / 0.8)")).toEqual({ r: 0, g: 128, b: 0 });
    expect(parseColorInput("rgb(300, 0, 0)")).toBeNull();
    expect(parseColorInput("hsl(0, 100, 50%)")).toBeNull();
    expect(parseColorInput("")).toBeNull();
  });
});

describe("contrast and palettes", () => {
  it("computes WCAG luminance and contrast ratios", () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1);
    expect(contrastRatio("#6B4BFF", "#FFFFFF")).toBeGreaterThan(4.5);
    expect(contrastRatio("#6B4BFF", "#FFFFFF")).toBeLessThan(5.8);
    expect(contrastRatio("#6B4BFF", "rgb(0, 0, 0)")).toBeLessThan(4.5);
    expect(contrastRatio("not-a-color", "#FFFFFF")).toBe(0);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(contrastRatio("#FFFFFF", "#000000"));
  });

  it("rates contrast thresholds", () => {
    expect(rateContrast(21)).toMatchObject({ aaNormal: true, aaLarge: true, aaaNormal: true, aaaLarge: true, label: "AAA" });
    expect(rateContrast(7)).toMatchObject({ label: "AAA" });
    expect(rateContrast(4.5)).toMatchObject({ aaNormal: true, aaaNormal: false, label: "AA" });
    expect(rateContrast(3)).toMatchObject({ aaNormal: false, aaLarge: true, label: "AA Large" });
    expect(rateContrast(2.99)).toMatchObject({ aaNormal: false, aaLarge: false, label: "Fail" });
  });

  it("mixes and rotates colors", () => {
    expect(mixRgb({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, 0.5)).toEqual({ r: 128, g: 128, b: 128 });
    expect(mixRgb({ r: 100, g: 100, b: 100 }, { r: 200, g: 200, b: 200 }, 2)).toEqual({ r: 200, g: 200, b: 200 });
    expect(rotateHue({ r: 255, g: 0, b: 0 }, 180)).toEqual({ r: 0, g: 255, b: 255 });
    expect(rotateHue({ r: 0, g: 0, b: 255 }, 180)).toEqual({ r: 255, g: 255, b: 0 });
    expect(rotateHue({ r: 255, g: 0, b: 0 }, 120)).toEqual({ r: 0, g: 255, b: 0 });
  });

  it("builds a 10-swatch palette with shades and harmonies", () => {
    const palette = buildPalette("#6B4BFF");
    expect(palette).toHaveLength(10);
    expect(palette[2]).toEqual({ hex: "#6B4BFF", name: "Base" });
    expect(palette.map((swatch) => swatch.name)).toEqual([
      "Tint 72%",
      "Tint 42%",
      "Base",
      "Shade 22%",
      "Shade 48%",
      "Complement",
      "Analogous −30°",
      "Analogous +30°",
      "Triad +120°",
      "Split +150°",
    ]);
    for (const swatch of palette) expect(swatch.hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(new Set(palette.map((swatch) => swatch.hex)).size).toBeGreaterThanOrEqual(8);
    expect(buildPalette("invalid")).toEqual([]);
  });

  it("extracts dominant opaque colors from RGBA pixel data", () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, 255, 0, 0, 255, 254, 1, 0, 255, 255, 0, 0, 255,
      0, 0, 255, 255, 0, 0, 255, 255,
      0, 255, 0, 0, 0, 255, 0, 10,
    ]);
    expect(extractPaletteFromPixels(pixels, 2)).toEqual(["#FF0000", "#0000FF"]);
    expect(extractPaletteFromPixels(pixels, 1)).toEqual(["#FF0000"]);
    expect(extractPaletteFromPixels(new Uint8ClampedArray([0, 0, 0, 0]), 3)).toEqual([]);
    expect(extractPaletteFromPixels(new Uint8ClampedArray(), 3)).toEqual([]);
  });
});
