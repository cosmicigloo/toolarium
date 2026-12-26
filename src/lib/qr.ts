export type QrContent =
  | { type: "url"; url: string }
  | { type: "text"; text: string }
  | { type: "wifi"; ssid: string; password: string; encryption: "WPA" | "WEP" | "nopass"; hidden: boolean }
  | { type: "email"; to: string; subject: string; body: string }
  | { type: "sms"; phone: string; message: string };

function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildQrPayload(content: QrContent): string {
  switch (content.type) {
    case "url":
      return normalizeUrl(content.url);
    case "text":
      return content.text;
    case "wifi": {
      const parts = [`WIFI:T:${content.encryption};`, `S:${escapeWifi(content.ssid)};`];
      if (content.encryption !== "nopass") parts.push(`P:${escapeWifi(content.password)};`);
      if (content.hidden) parts.push("H:true;");
      return `${parts.join("")};`;
    }
    case "email": {
      const params = new URLSearchParams();
      if (content.subject.trim()) params.set("subject", content.subject.trim());
      if (content.body.trim()) params.set("body", content.body.trim());
      const query = params.toString();
      return `mailto:${content.to.trim()}${query ? `?${query}` : ""}`;
    }
    case "sms":
      return `SMSTO:${content.phone.trim()}:${content.message}`;
    default:
      return "";
  }
}

export function validateQrContent(content: QrContent): string | null {
  switch (content.type) {
    case "url":
      if (!content.url.trim()) return "Enter a link to turn into a QR code.";
      if (/\s/.test(content.url.trim())) return "Links can’t contain spaces.";
      return null;
    case "text":
      if (!content.text.trim()) return "Enter some text to turn into a QR code.";
      return null;
    case "wifi":
      if (!content.ssid.trim()) return "Enter the Wi-Fi network name (SSID).";
      if (content.encryption !== "nopass" && !content.password) return "Enter the Wi-Fi password, or choose “Open”.";
      return null;
    case "email":
      if (!content.to.trim()) return "Enter the recipient’s email address.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.to.trim())) return "That email address doesn’t look right.";
      return null;
    case "sms":
      if (!content.phone.trim()) return "Enter the phone number.";
      return null;
    default:
      return null;
  }
}
