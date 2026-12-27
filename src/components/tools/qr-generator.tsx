"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, FileCode2, Link as LinkIcon, Mail, MessageSquare, QrCode, Type, Wifi } from "lucide-react";
import { Notice } from "@/components/tools/ui";
import { buildQrPayload, validateQrContent, type QrContent } from "@/lib/qr";
import { downloadBlob, errorMessage } from "@/lib/utils";

type QrType = QrContent["type"];
type Ecc = "L" | "M" | "Q" | "H";

const TYPES: Array<{ id: QrType; label: string; icon: typeof LinkIcon }> = [
  { id: "url", label: "Link", icon: LinkIcon },
  { id: "text", label: "Text", icon: Type },
  { id: "wifi", label: "Wi-Fi", icon: Wifi },
  { id: "email", label: "Email", icon: Mail },
  { id: "sms", label: "SMS", icon: MessageSquare },
];

const COLOR_PRESETS = [
  { label: "Classic", fg: "#111827", bg: "#FFFFFF" },
  { label: "Cosmic", fg: "#6B4BFF", bg: "#FFFFFF" },
  { label: "Midnight", fg: "#FFFFFF", bg: "#111827" },
  { label: "Forest", fg: "#064E3B", bg: "#ECFDF5" },
];

export function QrGenerator() {
  const [type, setType] = useState<QrType>("url");
  const [url, setUrl] = useState("https://github.com/cosmicigloo");
  const [text, setText] = useState("Hello from Toolarium!");
  const [wifi, setWifi] = useState({ ssid: "", password: "", encryption: "WPA" as "WPA" | "WEP" | "nopass", hidden: false });
  const [email, setEmail] = useState({ to: "", subject: "", body: "" });
  const [sms, setSms] = useState({ phone: "", message: "" });

  const size = 256;
  const [ecc, setEcc] = useState<Ecc>("M");
  const [margin, setMargin] = useState(2);
  const [fg, setFg] = useState("#111827");
  const [bg, setBg] = useState("#FFFFFF");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [svg, setSvg] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const content: QrContent =
    type === "url"
      ? { type: "url", url }
      : type === "text"
        ? { type: "text", text }
        : type === "wifi"
          ? { type: "wifi", ...wifi }
          : type === "email"
            ? { type: "email", ...email }
            : { type: "sms", ...sms };

  const validationError = validateQrContent(content);
  const payload = validationError ? "" : buildQrPayload(content);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (validationError || !payload) {
        setReady(false);
        setSvg("");
        return;
      }
      try {
        const options = {
          errorCorrectionLevel: ecc,
          margin,
          width: size,
          color: { dark: fg, light: bg },
        };
        await QRCode.toCanvas(canvas, payload, options);
        // qrcode.toCanvas sets inline pixel dimensions on the canvas element, which can
        // overflow the preview container on smaller screens.
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        const svgString = await QRCode.toString(payload, { ...options, type: "svg" });
        if (cancelled) return;
        setSvg(svgString);
        setReady(true);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setReady(false);
        setSvg("");
        setError(errorMessage(err, "This QR code could not be generated. Try shorter content or a lower error correction level."));
      }
    }, 140);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [payload, validationError, ecc, margin, size, fg, bg]);

  async function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) downloadBlob(blob, `qr-code-${type}.png`);
  }

  function downloadSvg() {
    if (!svg) return;
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `qr-code-${type}.svg`);
  }

  return (
    <div className="workspace">
      <div className="workspace-head">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <QrCode size={17} className="text-cosmic" aria-hidden="true" /> QR Code Generator
        </div>
        <span className="badge badge-neutral">Static · Never expires</span>
      </div>

      <div className="workspace-body">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-4">
            <div>
              <span className="label">What should the QR code contain?</span>
              <div className="tool-tabs w-full sm:w-auto" role="tablist" aria-label="QR code type">
                {TYPES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={type === item.id}
                    onClick={() => {
                      setType(item.id);
                      setError(null);
                    }}
                    className={`tool-tab flex-1 sm:flex-none ${type === item.id ? "tool-tab-active" : ""}`}
                    data-testid={`qr-type-${item.id}`}
                  >
                    <item.icon size={14} aria-hidden="true" /> {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
              {type === "url" ? (
                <div>
                  <label htmlFor="qr-url" className="label">
                    Website URL
                  </label>
                  <input
                    id="qr-url"
                    type="url"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="https://example.com"
                    className="input"
                    data-testid="qr-url-input"
                  />
                  <p className="mt-1.5 text-[0.75rem] text-ink-3">Missing https:// is added automatically.</p>
                </div>
              ) : null}

              {type === "text" ? (
                <div>
                  <label htmlFor="qr-text" className="label">
                    Text
                  </label>
                  <textarea
                    id="qr-text"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Type any message, note or code…"
                    className="textarea min-h-24"
                    maxLength={1200}
                  />
                  <p className="mt-1.5 text-[0.75rem] text-ink-3">{text.length} characters — shorter text makes an easier-to-scan code.</p>
                </div>
              ) : null}

              {type === "wifi" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="qr-wifi-ssid" className="label">
                      Network name (SSID)
                    </label>
                    <input
                      id="qr-wifi-ssid"
                      value={wifi.ssid}
                      onChange={(event) => setWifi({ ...wifi, ssid: event.target.value })}
                      placeholder="MyHomeWiFi"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-wifi-password" className="label">
                      Password
                    </label>
                    <input
                      id="qr-wifi-password"
                      value={wifi.password}
                      onChange={(event) => setWifi({ ...wifi, password: event.target.value })}
                      placeholder="Network password"
                      className="input"
                      disabled={wifi.encryption === "nopass"}
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-wifi-encryption" className="label">
                      Security
                    </label>
                    <select
                      id="qr-wifi-encryption"
                      value={wifi.encryption}
                      onChange={(event) => setWifi({ ...wifi, encryption: event.target.value as "WPA" | "WEP" | "nopass" })}
                      className="select"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open (no password)</option>
                    </select>
                  </div>
                  <label className="check-row sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={wifi.hidden}
                      onChange={(event) => setWifi({ ...wifi, hidden: event.target.checked })}
                      className="checkbox"
                    />
                    This network is hidden
                  </label>
                  <p className="text-[0.75rem] leading-relaxed text-ink-3 sm:col-span-2">
                    Scanning this code lets phones join the network without typing the password. Share it only with people you trust.
                  </p>
                </div>
              ) : null}

              {type === "email" ? (
                <div className="grid gap-3">
                  <div>
                    <label htmlFor="qr-email-to" className="label">
                      Recipient email
                    </label>
                    <input
                      id="qr-email-to"
                      type="email"
                      value={email.to}
                      onChange={(event) => setEmail({ ...email, to: event.target.value })}
                      placeholder="hello@example.com"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-email-subject" className="label">
                      Subject (optional)
                    </label>
                    <input
                      id="qr-email-subject"
                      value={email.subject}
                      onChange={(event) => setEmail({ ...email, subject: event.target.value })}
                      placeholder="Hello there"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-email-body" className="label">
                      Message (optional)
                    </label>
                    <textarea
                      id="qr-email-body"
                      value={email.body}
                      onChange={(event) => setEmail({ ...email, body: event.target.value })}
                      placeholder="Pre-filled email body…"
                      className="textarea min-h-20"
                    />
                  </div>
                </div>
              ) : null}

              {type === "sms" ? (
                <div className="grid gap-3">
                  <div>
                    <label htmlFor="qr-sms-phone" className="label">
                      Phone number
                    </label>
                    <input
                      id="qr-sms-phone"
                      type="tel"
                      value={sms.phone}
                      onChange={(event) => setSms({ ...sms, phone: event.target.value })}
                      placeholder="+1 555 123 4567"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-sms-message" className="label">
                      Pre-filled message
                    </label>
                    <textarea
                      id="qr-sms-message"
                      value={sms.message}
                      onChange={(event) => setSms({ ...sms, message: event.target.value })}
                      placeholder="Hi! I scanned your QR code."
                      className="textarea min-h-20"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
              <h2 className="text-sm font-bold text-ink">Style & size</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="qr-size" className="label">
                    PNG size
                  </label>
                  <select id="qr-size" value={size} disabled className="select select-sm">
                    <option value={256}>256 × 256 px</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="qr-ecc" className="label">
                    Error correction
                  </label>
                  <select id="qr-ecc" value={ecc} onChange={(event) => setEcc(event.target.value as Ecc)} className="select select-sm">
                    <option value="L">L — 7% recovery (smallest pattern)</option>
                    <option value="M">M — 15% recovery (balanced)</option>
                    <option value="Q">Q — 25% recovery</option>
                    <option value="H">H — 30% recovery (toughest)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="qr-fg" className="label">
                    Foreground
                  </label>
                  <div className="flex items-center gap-2">
                    <input id="qr-fg" type="color" value={fg} onChange={(event) => setFg(event.target.value)} className="h-9 w-11 cursor-pointer rounded-lg border border-line-strong bg-surface p-1" />
                    <input
                      value={fg.toUpperCase()}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setFg(value.length === 7 ? value : fg);
                      }}
                      onBlur={(event) => {
                        if (!/^#[0-9a-fA-F]{6}$/.test(event.target.value)) setFg(fg);
                      }}
                      className="input input-sm font-mono uppercase"
                      aria-label="Foreground hex color"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="qr-bg" className="label">
                    Background
                  </label>
                  <div className="flex items-center gap-2">
                    <input id="qr-bg" type="color" value={bg} onChange={(event) => setBg(event.target.value)} className="h-9 w-11 cursor-pointer rounded-lg border border-line-strong bg-surface p-1" />
                    <input
                      value={bg.toUpperCase()}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setBg(value.length === 7 ? value : bg);
                      }}
                      onBlur={(event) => {
                        if (!/^#[0-9a-fA-F]{6}$/.test(event.target.value)) setBg(bg);
                      }}
                      className="input input-sm font-mono uppercase"
                      aria-label="Background hex color"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="qr-margin" className="label">
                    Quiet zone margin: {margin}
                  </label>
                  <input id="qr-margin" type="range" min={0} max={6} step={1} value={margin} onChange={(event) => setMargin(Number(event.target.value))} className="range" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-ink-2">Presets:</span>
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setFg(preset.fg);
                        setBg(preset.bg);
                      }}
                      className="chip !px-2.5 !py-1.5 !text-[0.75rem]"
                    >
                      <span className="h-3 w-3 rounded-full border border-line" style={{ background: preset.fg }} aria-hidden="true" />
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[0.75rem] leading-relaxed text-ink-3">
                Tip: keep strong contrast between the foreground and background so every phone can read it.
              </p>
            </div>
          </div>

          {/* Preview */}
          <div className="order-first lg:order-none">
            <div className="sticky top-24 rounded-2xl border border-line bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">Live preview</p>
                <span className="badge badge-neutral">{size}px PNG · SVG</span>
              </div>
              <div className="mt-3 flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-line bg-white p-3">
                {validationError ? (
                  <div className="flex flex-col items-center gap-2 px-4 text-center">
                    <QrCode size={34} className="text-ink-3" aria-hidden="true" />
                    <p className="text-sm text-ink-3">Fill in the fields to see your QR code.</p>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    className="block max-h-full max-w-full rounded-lg object-contain"
                    data-testid="qr-canvas"
                    aria-label="QR code preview"
                  />
                )}
              </div>

              {validationError ? (
                <div className="mt-3">
                  <Notice tone="info">{validationError}</Notice>
                </div>
              ) : null}
              {error ? (
                <div className="mt-3">
                  <Notice tone="error">{error}</Notice>
                </div>
              ) : null}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={downloadPng} disabled={!ready || !!validationError} className="btn btn-cosmic btn-sm" data-testid="qr-download-png">
                  <Download size={14} aria-hidden="true" /> PNG
                </button>
                <button type="button" onClick={downloadSvg} disabled={!ready || !!validationError} className="btn btn-secondary btn-sm" data-testid="qr-download-svg">
                  <FileCode2 size={14} aria-hidden="true" /> SVG
                </button>
              </div>
              <p
                className="mt-3 break-all rounded-lg border border-line bg-surface px-2.5 py-2 font-mono text-[0.68rem] leading-relaxed text-ink-3"
                data-testid="qr-payload"
              >
                {payload || "—"}
              </p>
              <p className="mt-2 text-[0.72rem] leading-relaxed text-ink-3">
                Static QR codes never expire and don’t need a server or account. Print the SVG at any size.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
