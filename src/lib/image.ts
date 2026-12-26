import { isHeicFile } from "./utils";

export type OutputMime = "image/jpeg" | "image/png" | "image/webp";

export type DecodedImage = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  fileName: string;
  originalBytes: number;
  wasHeic: boolean;
};

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create a 2D canvas context.");
  return context;
}

async function loadWithImageElement(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("This image could not be decoded."));
      image.src = url;
    });
    return image;
  } finally {
    // The image has already been decoded into memory at this point.
    URL.revokeObjectURL(url);
  }
}

/** Convert a HEIC/HEIF file to a PNG blob using a lazily loaded decoder. */
export async function convertHeicToPng(file: Blob): Promise<Blob> {
  try {
    const heicModule = await import("heic2any");
    const converter = heicModule.default;
    const result = await converter({ blob: file, toType: "image/png", quality: 0.95 });
    const blob = Array.isArray(result) ? result[0] : result;
    if (!blob) throw new Error("The HEIC decoder returned no image.");
    return blob;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.toLowerCase().includes("heic")) throw error;
    throw new Error("This HEIC/HEIF image could not be decoded. Try exporting it as JPG from your phone.");
  }
}

/**
 * Decode any browser-supported image (plus HEIC/HEIF) into an oriented canvas.
 * EXIF orientation is applied automatically by createImageBitmap.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  const fileName = file.name || "image";
  let blob: Blob = file;
  let wasHeic = false;

  if (isHeicFile(file)) {
    blob = await convertHeicToPng(file);
    wasHeic = true;
  }

  let source: ImageBitmap | HTMLImageElement;
  let width = 0;
  let height = 0;
  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
  } catch {
    try {
      const image = await loadWithImageElement(blob);
      source = image;
      width = image.naturalWidth;
      height = image.naturalHeight;
    } catch {
      throw new Error(
        `“${fileName}” could not be decoded. It may be corrupted or in a format your browser does not support.`,
      );
    }
  }

  if (!width || !height) throw new Error(`“${fileName}” has no readable image data.`);

  const canvas = createCanvas(width, height);
  const context = get2dContext(canvas);
  context.drawImage(source, 0, 0, width, height);
  if (bitmap) bitmap.close();

  return {
    canvas,
    width,
    height,
    fileName,
    originalBytes: file.size,
    wasHeic,
  };
}

/** Draw a source canvas/image into a new canvas, filling white for JPEG output. */
export function drawToCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  mime: OutputMime,
): HTMLCanvasElement {
  const canvas = createCanvas(targetWidth, targetHeight);
  const context = get2dContext(canvas);
  if (mime === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: OutputMime, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("The image could not be encoded. Try a smaller size or a different format."));
          return;
        }
        if (blob.type && blob.type !== mime) {
          const label = mime === "image/webp" ? "WebP" : mime === "image/png" ? "PNG" : "JPG";
          reject(new Error(`Your browser could not export ${label}. Try a different output format.`));
          return;
        }
        resolve(blob);
      },
      mime,
      mime === "image/png" ? undefined : quality,
    );
  });
}

/** Apply clockwise rotation (0/90/180/270) and optional horizontal/vertical flips. */
export function orientCanvas(source: HTMLCanvasElement, rotation: number, flipH = false, flipV = false): HTMLCanvasElement {
  const normalized = ((rotation % 360) + 360) % 360;
  const swap = normalized === 90 || normalized === 270;
  const width = swap ? source.height : source.width;
  const height = swap ? source.width : source.height;
  const canvas = createCanvas(width, height);
  const context = get2dContext(canvas);
  context.translate(width / 2, height / 2);
  context.rotate((normalized * Math.PI) / 180);
  context.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

export function cropCanvas(
  source: HTMLCanvasElement,
  rect: { x: number; y: number; width: number; height: number },
  background?: string,
): HTMLCanvasElement {
  const canvas = createCanvas(rect.width, rect.height);
  const context = get2dContext(canvas);
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be loaded."));
    image.src = src;
  });
}

export function fileToImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return loadImageElement(url).finally(() => URL.revokeObjectURL(url));
}

export function mimeLabel(mime: string): string {
  if (mime === "image/jpeg") return "JPG";
  if (mime === "image/png") return "PNG";
  if (mime === "image/webp") return "WebP";
  if (mime === "image/avif") return "AVIF";
  if (mime === "image/gif") return "GIF";
  if (mime === "image/bmp") return "BMP";
  return mime || "Image";
}
