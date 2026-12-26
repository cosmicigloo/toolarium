import { clamp } from "./utils";

export type Size = { width: number; height: number };
export type CropRect = { x: number; y: number; width: number; height: number };
export type CropHandle = "nw" | "ne" | "sw" | "se";

export function fitWithin(width: number, height: number, maxWidth: number, maxHeight: number): Size {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function scaleByPercent(width: number, height: number, percent: number): Size {
  const factor = Math.max(1, percent) / 100;
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  };
}

export function centeredCrop(width: number, height: number, aspect?: number): CropRect {
  if (!aspect || aspect <= 0) return { x: 0, y: 0, width, height };
  let cropWidth = width;
  let cropHeight = width / aspect;
  if (cropHeight > height) {
    cropHeight = height;
    cropWidth = height * aspect;
  }
  cropWidth = Math.max(1, Math.round(cropWidth));
  cropHeight = Math.max(1, Math.round(cropHeight));
  return {
    x: Math.round((width - cropWidth) / 2),
    y: Math.round((height - cropHeight) / 2),
    width: cropWidth,
    height: cropHeight,
  };
}

/** Clamp a crop rectangle to the image bounds with a minimum size. */
export function normalizeCropRect(rect: CropRect, width: number, height: number, minSize = 16): CropRect {
  const w = clamp(rect.width, Math.min(minSize, width), width);
  const h = clamp(rect.height, Math.min(minSize, height), height);
  const x = clamp(rect.x, 0, width - w);
  const y = clamp(rect.y, 0, height - h);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(w),
    height: Math.round(h),
  };
}

export function moveCropRect(start: CropRect, dx: number, dy: number, width: number, height: number): CropRect {
  return {
    x: Math.round(clamp(start.x + dx, 0, width - start.width)),
    y: Math.round(clamp(start.y + dy, 0, height - start.height)),
    width: start.width,
    height: start.height,
  };
}

/**
 * Resize a crop rect by dragging a corner handle.
 * When `aspect` (width / height) is set, the opposite corner stays anchored and
 * the dominant drag axis drives the size.
 */
export function resizeCropRect(
  start: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  bounds: Size,
  aspect?: number,
  minSize = 16,
): CropRect {
  const right = start.x + start.width;
  const bottom = start.y + start.height;

  if (!aspect || aspect <= 0) {
    let x1 = start.x;
    let y1 = start.y;
    let x2 = right;
    let y2 = bottom;
    const minW = Math.min(minSize, bounds.width);
    const minH = Math.min(minSize, bounds.height);

    if (handle === "nw" || handle === "sw") {
      x1 = clamp(start.x + dx, 0, right - minW);
    } else {
      x2 = clamp(right + dx, start.x + minW, bounds.width);
    }
    if (handle === "nw" || handle === "ne") {
      y1 = clamp(start.y + dy, 0, bottom - minH);
    } else {
      y2 = clamp(bottom + dy, start.y + minH, bounds.height);
    }
    return {
      x: Math.round(x1),
      y: Math.round(y1),
      width: Math.round(x2 - x1),
      height: Math.round(y2 - y1),
    };
  }

  // Locked aspect ratio: anchor the corner opposite the dragged handle.
  const anchorX = handle === "nw" || handle === "sw" ? right : start.x;
  const anchorY = handle === "nw" || handle === "ne" ? bottom : start.y;
  const maxWidth = handle === "nw" || handle === "sw" ? anchorX : bounds.width - anchorX;
  const maxHeight = handle === "nw" || handle === "ne" ? anchorY : bounds.height - anchorY;

  const growX = handle === "nw" || handle === "sw" ? -dx : dx;
  const growY = handle === "nw" || handle === "ne" ? -dy : dy;
  const widthFromX = start.width + growX;
  const widthFromY = (start.height + growY) * aspect;
  const width = Math.abs(widthFromX - start.width) >= Math.abs(widthFromY - start.width) ? widthFromX : widthFromY;

  const minWidth = Math.min(Math.max(minSize, aspect * minSize), maxWidth, maxHeight * aspect);
  const clampedWidth = clamp(width, minWidth, Math.min(maxWidth, maxHeight * aspect));
  const clampedHeight = clampedWidth / aspect;

  const x = handle === "nw" || handle === "sw" ? anchorX - clampedWidth : anchorX;
  const y = handle === "nw" || handle === "ne" ? anchorY - clampedHeight : anchorY;

  return {
    x: Math.round(clamp(x, 0, bounds.width - clampedWidth)),
    y: Math.round(clamp(y, 0, bounds.height - clampedHeight)),
    width: Math.round(clampedWidth),
    height: Math.round(clampedHeight),
  };
}

/** Rotate an image clockwise by 0/90/180/270 degrees and optionally flip it. */
export function orientedSize(width: number, height: number, rotation: number): Size {
  const normalized = ((rotation % 360) + 360) % 360;
  return normalized === 90 || normalized === 270 ? { width: height, height: width } : { width, height };
}

/** Find the best starting crop when the source image orientation changes. */
export function initialCropForImage(width: number, height: number, aspect?: number): CropRect {
  return centeredCrop(width, height, aspect);
}

export const IMAGE_PRESETS = [
  { id: "ig-post", label: "Instagram post", width: 1080, height: 1080 },
  { id: "ig-story", label: "Instagram story", width: 1080, height: 1920 },
  { id: "yt-thumb", label: "YouTube thumbnail", width: 1280, height: 720 },
  { id: "x-post", label: "X / Twitter post", width: 1600, height: 900 },
  { id: "fb-cover", label: "Facebook cover", width: 1640, height: 624 },
  { id: "li-post", label: "LinkedIn post", width: 1200, height: 627 },
] as const;
