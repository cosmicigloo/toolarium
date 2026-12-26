import { describe, expect, it } from "vitest";
import {
  IMAGE_PRESETS,
  centeredCrop,
  fitWithin,
  initialCropForImage,
  moveCropRect,
  normalizeCropRect,
  orientedSize,
  resizeCropRect,
  scaleByPercent,
} from "./image-math";

describe("image sizing math", () => {
  it("fits images inside a bounding box while preserving aspect ratio", () => {
    expect(fitWithin(4000, 3000, 800, 800)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1000, 4000, 800, 800)).toEqual({ width: 200, height: 800 });
    expect(fitWithin(100, 100, 50, 200)).toEqual({ width: 50, height: 50 });
    expect(fitWithin(50, 50, 100, 100)).toEqual({ width: 100, height: 100 });
    expect(fitWithin(0, 100, 50, 50)).toEqual({ width: 0, height: 0 });
    expect(fitWithin(-1, -1, 50, 50)).toEqual({ width: 0, height: 0 });
  });

  it("scales by percentage with a minimum of one pixel", () => {
    expect(scaleByPercent(100, 50, 50)).toEqual({ width: 50, height: 25 });
    expect(scaleByPercent(100, 50, 150)).toEqual({ width: 150, height: 75 });
    expect(scaleByPercent(10, 10, 0)).toEqual({ width: 1, height: 1 });
    expect(scaleByPercent(10, 10, -50)).toEqual({ width: 1, height: 1 });
  });

  it("orients sizes for rotations", () => {
    expect(orientedSize(400, 300, 0)).toEqual({ width: 400, height: 300 });
    expect(orientedSize(400, 300, 90)).toEqual({ width: 300, height: 400 });
    expect(orientedSize(400, 300, 180)).toEqual({ width: 400, height: 300 });
    expect(orientedSize(400, 300, 270)).toEqual({ width: 300, height: 400 });
    expect(orientedSize(400, 300, -90)).toEqual({ width: 300, height: 400 });
    expect(orientedSize(400, 300, 450)).toEqual({ width: 300, height: 400 });
  });
});

describe("crop rectangle math", () => {
  it("builds a centered crop for a target aspect ratio", () => {
    expect(centeredCrop(1000, 500, 1)).toEqual({ x: 250, y: 0, width: 500, height: 500 });
    expect(centeredCrop(500, 1000, 1)).toEqual({ x: 0, y: 250, width: 500, height: 500 });
    expect(centeredCrop(1920, 1080, 16 / 9)).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
    expect(centeredCrop(1000, 500, 2)).toEqual({ x: 0, y: 0, width: 1000, height: 500 });
    expect(centeredCrop(640, 480)).toEqual({ x: 0, y: 0, width: 640, height: 480 });
    expect(initialCropForImage(640, 480)).toEqual({ x: 0, y: 0, width: 640, height: 480 });
  });

  it("normalises out-of-bounds crop rectangles", () => {
    expect(normalizeCropRect({ x: -20, y: 900, width: 2000, height: 5000 }, 800, 600, 16)).toEqual({
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
    expect(normalizeCropRect({ x: 10, y: 20, width: 2, height: 3 }, 800, 600, 16)).toEqual({
      x: 10,
      y: 20,
      width: 16,
      height: 16,
    });
    expect(normalizeCropRect({ x: 0, y: 0, width: 5000, height: 5000 }, 800, 600, 16)).toEqual({
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
  });

  it("moves a crop rectangle without leaving the image", () => {
    const start = { x: 100, y: 50, width: 200, height: 100 };
    expect(moveCropRect(start, 30, -20, 500, 500)).toEqual({ x: 130, y: 30, width: 200, height: 100 });
    expect(moveCropRect(start, -500, -500, 500, 500)).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(moveCropRect(start, 1000, 1000, 500, 500)).toEqual({ x: 300, y: 400, width: 200, height: 100 });
  });

  it("resizes a crop rectangle from free handles", () => {
    const start = { x: 100, y: 100, width: 200, height: 150 };
    const bounds = { width: 500, height: 500 };
    expect(resizeCropRect(start, "se", 50, 25, bounds)).toEqual({ x: 100, y: 100, width: 250, height: 175 });
    expect(resizeCropRect(start, "nw", -50, -25, bounds)).toEqual({ x: 50, y: 75, width: 250, height: 175 });
    expect(resizeCropRect(start, "ne", 50, -25, bounds)).toEqual({ x: 100, y: 75, width: 250, height: 175 });
    expect(resizeCropRect(start, "sw", -50, 25, bounds)).toEqual({ x: 50, y: 100, width: 250, height: 175 });

    // Bounds and minimum size are enforced.
    expect(resizeCropRect(start, "se", 1000, 1000, bounds)).toEqual({ x: 100, y: 100, width: 400, height: 400 });
    expect(resizeCropRect(start, "nw", -1000, -1000, bounds)).toEqual({ x: 0, y: 0, width: 300, height: 250 });
    const tiny = resizeCropRect(start, "se", -1000, -1000, bounds, undefined, 16);
    expect(tiny).toEqual({ x: 100, y: 100, width: 16, height: 16 });
    const tinyNw = resizeCropRect(start, "nw", 1000, 1000, bounds, undefined, 16);
    expect(tinyNw).toEqual({ x: 284, y: 234, width: 16, height: 16 });
  });

  it("resizes a crop rectangle with a locked aspect ratio", () => {
    const start = { x: 100, y: 100, width: 200, height: 200 };
    const bounds = { width: 500, height: 500 };
    expect(resizeCropRect(start, "se", 100, 0, bounds, 1)).toEqual({ x: 100, y: 100, width: 300, height: 300 });
    expect(resizeCropRect(start, "nw", -50, -50, bounds, 1)).toEqual({ x: 50, y: 50, width: 250, height: 250 });
    expect(resizeCropRect(start, "ne", 50, -50, bounds, 1)).toEqual({ x: 100, y: 50, width: 250, height: 250 });
    expect(resizeCropRect(start, "sw", -50, 50, bounds, 1)).toEqual({ x: 50, y: 100, width: 250, height: 250 });
    // Stops at the right/bottom edge.
    const clamped = resizeCropRect(start, "se", 1000, 1000, bounds, 1);
    expect(clamped.width).toBe(clamped.height);
    expect(clamped.x + clamped.width).toBeLessThanOrEqual(500);
    expect(clamped.y + clamped.height).toBeLessThanOrEqual(500);
    expect(clamped.width).toBeGreaterThanOrEqual(200);
  });

  it("exposes ready-made image presets", () => {
    expect(IMAGE_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of IMAGE_PRESETS) {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
    }
  });
});
