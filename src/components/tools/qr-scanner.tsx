"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, ExternalLink, ImageUp, Loader2, QrCode, ScanLine, Square, X } from "lucide-react";
import { FileDropzone } from "@/components/tools/file-dropzone";
import { CopyButton, Notice } from "@/components/tools/ui";
import { decodeImageFile, get2dContext } from "@/lib/image";
import { errorMessage, isImageFile } from "@/lib/utils";

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    // Not a URL.
  }
  return null;
}

function scanCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = get2dContext(canvas);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const first = jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
  return first?.data ?? null;
}

function scaledCanvas(source: CanvasImageSource, width: number, height: number, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = get2dContext(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function QrScanner() {
  const [canUseCamera] = useState(
    () =>
      typeof navigator !== "undefined" &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof window !== "undefined" &&
      window.isSecureContext,
  );
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [resultSource, setResultSource] = useState<"camera" | "image" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanningRef = useRef(false);

  useEffect(() => {
    return () => {
      scanningRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    setScanning(false);
    setStarting(false);
  }, []);

  const acceptResult = useCallback((value: string, source: "camera" | "image") => {
    setResult(value);
    setResultSource(source);
    setError(null);
  }, []);

  const tickRef = useRef<() => void>(() => {});

  // The scan loop lives in a ref so each frame can reschedule itself without
  // referencing its own initialiser.
  useEffect(() => {
    tickRef.current = () => {
      if (!scanningRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        try {
          const canvas = scaledCanvas(video, video.videoWidth, video.videoHeight, 720);
          const found = scanCanvas(canvas);
          if (found) {
            scanningRef.current = false;
            if (streamRef.current) {
              streamRef.current.getTracks().forEach((track) => track.stop());
              streamRef.current = null;
            }
            const currentVideo = videoRef.current;
            if (currentVideo) {
              currentVideo.pause();
              currentVideo.srcObject = null;
            }
            setScanning(false);
            acceptResult(found, "camera");
            return;
          }
        } catch {
          // Skip a bad frame and keep scanning.
        }
      }
      rafRef.current = requestAnimationFrame(() => tickRef.current());
    };
  });

  const scheduleTick = useCallback(() => {
    rafRef.current = requestAnimationFrame(() => tickRef.current());
  }, []);

  async function startCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera scanning isn’t available in this browser. You can scan a QR code from an image below instead.");
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play();
      scanningRef.current = true;
      setScanning(true);
      setStarting(false);
      scheduleTick();
    } catch (err) {
      stopCamera();
      const name = (err as { name?: string })?.name ?? "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError("Camera permission was blocked. Allow camera access in your browser, or scan an image below.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setError("No camera was found on this device. You can still scan a QR code from an image below.");
      } else if (name === "NotReadableError") {
        setError("The camera is already in use by another app. Close it and try again, or scan an image below.");
      } else {
        setError(errorMessage(err, "The camera could not be started. You can scan an image below instead."));
      }
    }
  }

  async function handleImage(files: File[]) {
    const file = files[0];
    if (!file) return;
    if (!isImageFile(file)) {
      setError("Please choose an image file containing a QR code.");
      return;
    }
    stopCamera();
    setDecoding(true);
    setError(null);
    try {
      const decoded = await decodeImageFile(file);
      let found: string | null = null;
      for (const maxSide of [1600, 900, 480]) {
        const canvas = scaledCanvas(decoded.canvas, decoded.width, decoded.height, maxSide);
        found = scanCanvas(canvas);
        if (found) break;
      }
      if (found) {
        acceptResult(found, "image");
      } else {
        setError("No QR code was found in that image. Try a sharper, brighter or more tightly cropped picture.");
      }
    } catch (err) {
      setError(errorMessage(err, "That image could not be read."));
    } finally {
      setDecoding(false);
    }
  }

  const link = result ? safeHttpUrl(result) : null;

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <ScanLine size={17} className="text-cosmic" aria-hidden="true" /> QR Code Scanner
        </div>
        <span className="badge badge-neutral">Camera or image</span>
      </div>

      <div className="workspace-body space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Camera */}
          <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="camera-scan-heading">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 id="camera-scan-heading" className="flex items-center gap-2 text-sm font-bold text-ink">
                <Camera size={15} className="text-cosmic" aria-hidden="true" /> Scan with camera
              </h2>
              {scanning ? (
                <span className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-cosmic-ink">
                  <span className="rec-dot" aria-hidden="true" /> Scanning
                </span>
              ) : null}
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-[#0c0e14]">
              <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${scanning ? "block" : "hidden"}`} data-testid="qr-video" />
              {scanning ? (
                <>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <div className="relative h-[58%] w-[58%] max-w-56 rounded-2xl border-2 border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,0.28)]">
                      <span className="absolute left-1/2 top-1/2 h-0.5 w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cosmic shadow-[0_0_12px_var(--cosmic)] animate-pulse-soft" />
                    </div>
                  </div>
                  <p className="pointer-events-none absolute bottom-2.5 left-0 right-0 text-center text-xs font-medium text-white/90">
                    Point your camera at a QR code
                  </p>
                </>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2.5 p-5 text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-white">
                    {starting ? <Loader2 size={22} className="animate-spin" aria-hidden="true" /> : <QrCode size={22} aria-hidden="true" />}
                  </span>
                  <p className="text-sm font-semibold text-white">{starting ? "Requesting camera…" : "Scan a QR code live"}</p>
                  <p className="max-w-xs text-[0.78rem] leading-relaxed text-white/65">
                    {canUseCamera
                      ? "Your browser will ask for camera permission. Video is analysed on your device and never uploaded."
                      : "Camera scanning isn’t available here — use the image option instead."}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-3">
              {scanning ? (
                <button type="button" onClick={stopCamera} className="btn btn-secondary w-full">
                  <Square size={14} aria-hidden="true" /> Stop camera
                </button>
              ) : (
                <button type="button" onClick={startCamera} disabled={starting || !canUseCamera} className="btn btn-cosmic w-full" data-testid="qr-start-camera">
                  {starting ? "Starting…" : <><Camera size={15} aria-hidden="true" /> Start camera</>}
                </button>
              )}
            </div>
          </section>

          {/* Image upload */}
          <section className="rounded-2xl border border-line bg-surface-2 p-3.5" aria-labelledby="image-scan-heading">
            <h2 id="image-scan-heading" className="mb-2.5 flex items-center gap-2 text-sm font-bold text-ink">
              <ImageUp size={15} className="text-cosmic" aria-hidden="true" /> Scan from an image
            </h2>
            <FileDropzone
              accept="image/*,.heic,.heif"
              onFiles={handleImage}
              disabled={decoding}
              title={decoding ? "Looking for a QR code…" : "Drop a screenshot or photo"}
              hint="PNG, JPG, WebP and HEIC images work. The code is decoded right here in your browser."
              icon={decoding ? <Loader2 size={21} className="animate-spin" aria-hidden="true" /> : <ImageUp size={21} aria-hidden="true" />}
              testId="qr-image-dropzone"
              className="!py-8"
            />
            <p className="mt-3 text-[0.76rem] leading-relaxed text-ink-3">
              Works with QR codes on receipts, posters, screenshots and packaging — no camera needed.
            </p>
          </section>
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}

        {result !== null ? (
          <section className="rounded-2xl border border-cosmic/40 bg-cosmic-softer p-4" aria-live="polite" data-testid="qr-result">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-cosmic-ink">
                <QrCode size={14} aria-hidden="true" /> QR code found{resultSource === "image" ? " in image" : " by camera"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setResultSource(null);
                }}
                className="btn btn-ghost btn-sm"
              >
                <X size={14} aria-hidden="true" /> Clear
              </button>
            </div>
            <p
              className="mt-3 max-h-56 overflow-y-auto break-all rounded-xl border border-line bg-surface px-3.5 py-3 font-mono text-[0.86rem] leading-relaxed text-ink"
              data-testid="qr-result-text"
            >
              {result || "(empty QR code)"}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CopyButton text={result} label="Copy result" testId="qr-copy-result" />
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-cosmic btn-sm" data-testid="qr-open-link">
                  <ExternalLink size={14} aria-hidden="true" /> Open link
                </a>
              ) : null}
            </div>
            {link ? (
              <p className="mt-2 text-[0.74rem] text-ink-3">
                This looks like a web link. Only open it if you trust where the QR code came from.
              </p>
            ) : (
              <p className="mt-2 text-[0.74rem] text-ink-3">Plain text or data — for safety, only http(s) links can be opened directly.</p>
            )}
          </section>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-4 text-center text-[0.82rem] text-ink-3">
            Scan results will appear here. Nothing is sent to a server.
          </div>
        )}
      </div>
    </div>
  );
}
