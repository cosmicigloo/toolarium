"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { Loader2 } from "lucide-react";

function ToolLoading({ label }: { label: string }) {
  return (
    <div
      className="workspace flex min-h-[16rem] flex-col items-center justify-center gap-2.5 text-sm text-ink-2"
      role="status"
      data-testid="tool-loading"
    >
      <Loader2 size={22} className="animate-spin text-cosmic" aria-hidden="true" />
      Loading {label}…
    </div>
  );
}

const loading = (label: string) => function ToolLoadingFallback() {
  return <ToolLoading label={label} />;
};

/**
 * Each tool is loaded through next/dynamic so PDF.js, JSZip, QR and HEIC
 * libraries are only fetched on the page that actually needs them.
 */
const registry: Record<string, ComponentType> = {
  "pdf-viewer": dynamic(() => import("@/components/tools/pdf-viewer").then((m) => m.PdfViewer), {
    ssr: false,
    loading: loading("PDF Viewer"),
  }),
  "pdf-editor": dynamic(() => import("@/components/tools/pdf-editor").then((m) => m.PdfEditor), {
    ssr: false,
    loading: loading("PDF Editor"),
  }),
  "merge-pdf": dynamic(() => import("@/components/tools/merge-pdf").then((m) => m.MergePdf), {
    ssr: false,
    loading: loading("Merge PDF"),
  }),
  "organize-pdf": dynamic(() => import("@/components/tools/organize-pdf").then((m) => m.OrganizePdf), {
    ssr: false,
    loading: loading("Split & Organize PDF"),
  }),
  "images-to-pdf": dynamic(() => import("@/components/tools/images-to-pdf").then((m) => m.ImagesToPdf), {
    ssr: false,
    loading: loading("Images to PDF"),
  }),
  "pdf-to-images": dynamic(() => import("@/components/tools/pdf-to-images").then((m) => m.PdfToImages), {
    ssr: false,
    loading: loading("PDF to Images"),
  }),
  "image-compressor": dynamic(() => import("@/components/tools/image-compressor").then((m) => m.ImageCompressor), {
    ssr: false,
    loading: loading("Image Compressor"),
  }),
  "image-resizer": dynamic(() => import("@/components/tools/image-resizer").then((m) => m.ImageResizer), {
    ssr: false,
    loading: loading("Image Resizer"),
  }),
  "image-cropper": dynamic(() => import("@/components/tools/image-cropper").then((m) => m.ImageCropper), {
    ssr: false,
    loading: loading("Image Cropper"),
  }),
  "image-converter": dynamic(() => import("@/components/tools/image-converter").then((m) => m.ImageConverter), {
    ssr: false,
    loading: loading("Image Converter"),
  }),
  "qr-code-generator": dynamic(() => import("@/components/tools/qr-generator").then((m) => m.QrGenerator), {
    ssr: false,
    loading: loading("QR Code Generator"),
  }),
  "qr-code-scanner": dynamic(() => import("@/components/tools/qr-scanner").then((m) => m.QrScanner), {
    ssr: false,
    loading: loading("QR Code Scanner"),
  }),
  "password-generator": dynamic(() => import("@/components/tools/password-generator").then((m) => m.PasswordGeneratorTool), {
    ssr: false,
    loading: loading("Password Generator"),
  }),
  "unit-converter": dynamic(() => import("@/components/tools/unit-converter").then((m) => m.UnitConverter), {
    ssr: false,
    loading: loading("Unit Converter"),
  }),
  "word-counter": dynamic(() => import("@/components/tools/word-counter").then((m) => m.WordCounter), {
    ssr: false,
    loading: loading("Word Counter"),
  }),
  "case-converter": dynamic(() => import("@/components/tools/case-converter").then((m) => m.CaseConverter), {
    ssr: false,
    loading: loading("Case Converter"),
  }),
  "json-formatter": dynamic(() => import("@/components/tools/json-formatter").then((m) => m.JsonFormatter), {
    ssr: false,
    loading: loading("JSON Formatter"),
  }),
  "base64-encoder-decoder": dynamic(() => import("@/components/tools/base64-tool").then((m) => m.Base64Tool), {
    ssr: false,
    loading: loading("Base64 Encoder & Decoder"),
  }),
  "screen-recorder": dynamic(() => import("@/components/tools/screen-recorder").then((m) => m.ScreenRecorder), {
    ssr: false,
    loading: loading("Screen Recorder"),
  }),
  "color-picker": dynamic(() => import("@/components/tools/color-picker").then((m) => m.ColorPicker), {
    ssr: false,
    loading: loading("Color Picker & Palette"),
  }),
};

export function ToolRunner({ slug }: { slug: string }) {
  const Component = registry[slug];
  if (!Component) {
    return (
      <div className="notice">
        This tool isn’t available yet. Head back to the <a className="text-link" href="/toolarium/tools/">tool catalog</a>.
      </div>
    );
  }
  return <Component />;
}
