import { describe, expect, it } from "vitest";
import { buildQrPayload, normalizeUrl, validateQrContent } from "./qr";

describe("QR payload builders", () => {
  it("normalises URLs", () => {
    expect(normalizeUrl("  example.com/path?x=1  ")).toBe("https://example.com/path?x=1");
    expect(normalizeUrl("https://toolarium.dev")).toBe("https://toolarium.dev");
    expect(normalizeUrl("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeUrl("mailto:hi@example.com")).toBe("mailto:hi@example.com");
    expect(normalizeUrl("   ")).toBe("");
  });

  it("builds plain text and URL payloads", () => {
    expect(buildQrPayload({ type: "text", text: "Hello QR" })).toBe("Hello QR");
    expect(buildQrPayload({ type: "url", url: " example.com " })).toBe("https://example.com");
  });

  it("builds Wi-Fi payloads with escaping and optional fields", () => {
    expect(
      buildQrPayload({
        type: "wifi",
        ssid: "Cafe; \"Guest\"",
        password: "p:a\\ss",
        encryption: "WPA",
        hidden: true,
      }),
    ).toBe('WIFI:T:WPA;S:Cafe\\; \\"Guest\\";P:p\\:a\\\\ss;H:true;;');

    expect(
      buildQrPayload({ type: "wifi", ssid: "Guest", password: "ignored", encryption: "nopass", hidden: false }),
    ).toBe("WIFI:T:nopass;S:Guest;;");

    expect(
      buildQrPayload({ type: "wifi", ssid: "Home", password: "secret", encryption: "WEP", hidden: false }),
    ).toBe("WIFI:T:WEP;S:Home;P:secret;;");
  });

  it("builds email and SMS payloads", () => {
    expect(
      buildQrPayload({ type: "email", to: " hi@example.com ", subject: "Hello there", body: "Hi!" }),
    ).toBe("mailto:hi@example.com?subject=Hello+there&body=Hi%21");
    expect(buildQrPayload({ type: "email", to: "hi@example.com", subject: "  ", body: "" })).toBe(
      "mailto:hi@example.com",
    );
    expect(buildQrPayload({ type: "sms", phone: " +15551234567 ", message: "Hi there" })).toBe(
      "SMSTO:+15551234567:Hi there",
    );
  });
});

describe("QR validation", () => {
  it("accepts valid content", () => {
    expect(validateQrContent({ type: "url", url: "example.com" })).toBeNull();
    expect(validateQrContent({ type: "text", text: "hello" })).toBeNull();
    expect(validateQrContent({ type: "wifi", ssid: "Home", password: "secret", encryption: "WPA", hidden: false })).toBeNull();
    expect(validateQrContent({ type: "wifi", ssid: "Guest", password: "", encryption: "nopass", hidden: false })).toBeNull();
    expect(validateQrContent({ type: "email", to: "hi@example.com", subject: "", body: "" })).toBeNull();
    expect(validateQrContent({ type: "sms", phone: "12345", message: "" })).toBeNull();
  });

  it("explains what is missing", () => {
    expect(validateQrContent({ type: "url", url: "  " })).toContain("Enter a link");
    expect(validateQrContent({ type: "url", url: "has space.com" })).toContain("spaces");
    expect(validateQrContent({ type: "text", text: "" })).toContain("Enter some text");
    expect(validateQrContent({ type: "wifi", ssid: "", password: "x", encryption: "WPA", hidden: false })).toContain("SSID");
    expect(validateQrContent({ type: "wifi", ssid: "Home", password: "", encryption: "WPA", hidden: false })).toContain(
      "password",
    );
    expect(validateQrContent({ type: "email", to: "", subject: "", body: "" })).toContain("recipient");
    expect(validateQrContent({ type: "email", to: "not-an-email", subject: "", body: "" })).toContain("doesn’t look right");
    expect(validateQrContent({ type: "sms", phone: " ", message: "" })).toContain("phone number");
  });
});
