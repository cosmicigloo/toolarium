import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";

/** Create a simple multi-page PDF with a visible label on every page. */
export async function makeTestPdf(
  labels: string[],
  options: { width?: number; height?: number } = {},
): Promise<Buffer> {
  const width = options.width ?? 420;
  const height = options.height ?? 594;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (const label of labels) {
    const page = doc.addPage([width, height]);
    page.drawRectangle({
      x: 24,
      y: 24,
      width: width - 48,
      height: height - 48,
      borderColor: rgb(0.42, 0.29, 1),
      borderWidth: 2,
      color: rgb(0.97, 0.97, 1),
    });
    page.drawText("Toolarium test document", {
      x: 44,
      y: height - 80,
      size: 14,
      font: bold,
      color: rgb(0.42, 0.29, 1),
    });
    page.drawText(label, {
      x: 44,
      y: height - 150,
      size: 34,
      font,
      color: rgb(0.07, 0.08, 0.11),
    });
    page.drawRectangle({
      x: 44,
      y: 80,
      width: width - 88,
      height: 54,
      color: label.length % 2 === 0 ? rgb(1, 0.88, 0.62) : rgb(0.8, 0.92, 1),
    });
  }

  return Buffer.from(await doc.save());
}

/** Create a colourful gradient PNG so compression/conversion have real data to chew on. */
export async function makeTestPng(width = 640, height = 420, format: "png" | "jpeg" | "webp" = "png"): Promise<Buffer> {
  const channels = 3;
  const raw = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * channels;
      const wave = Math.round(40 * Math.sin((x + y) / 23));
      raw[i] = Math.max(0, Math.min(255, Math.round((x / width) * 255) + wave));
      raw[i + 1] = Math.max(0, Math.min(255, Math.round((y / height) * 255) - wave));
      raw[i + 2] = Math.max(0, Math.min(255, 150 + Math.round(90 * Math.sin(x / 47) * Math.cos(y / 31))));
    }
  }
  const pipeline = sharp(raw, { raw: { width, height, channels } });
  if (format === "jpeg") return pipeline.jpeg({ quality: 92 }).toBuffer();
  if (format === "webp") return pipeline.webp({ quality: 92 }).toBuffer();
  return pipeline.png({ compressionLevel: 6 }).toBuffer();
}

/** Create a four-quadrant image for palette extraction tests. */
export async function makeQuadrantPng(): Promise<Buffer> {
  const width = 240;
  const height = 160;
  const raw = Buffer.alloc(width * height * 3);
  const colors = [
    [230, 57, 70],
    [42, 157, 143],
    [69, 123, 157],
    [244, 162, 97],
  ];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const quadrant = (y < height / 2 ? 0 : 2) + (x < width / 2 ? 0 : 1);
      const color = colors[quadrant];
      const i = (y * width + x) * 3;
      raw[i] = color[0];
      raw[i + 1] = color[1];
      raw[i + 2] = color[2];
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

/** Create a QR code PNG for the scanner test. */
export async function makeQrPng(text: string, width = 512): Promise<Buffer> {
  return QRCode.toBuffer(text, { type: "png", width, margin: 2, errorCorrectionLevel: "M" });
}

/** Decode the text stored in a QR code PNG (or any sharp-readable image). */
export async function decodeQrPng(buffer: Buffer): Promise<string | null> {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
}
