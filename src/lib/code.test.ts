import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  decodeBase64Text,
  encodeBase64Text,
  formatJson,
  formatJsonValue,
  minifyJson,
  parseJson,
  sortJsonValue,
} from "./code";

describe("JSON formatter", () => {
  it("parses valid JSON of every top-level type", () => {
    expect(parseJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseJson("[1,2]")).toEqual({ ok: true, value: [1, 2] });
    expect(parseJson("null")).toEqual({ ok: true, value: null });
    expect(parseJson(" 42 ")).toEqual({ ok: true, value: 42 });
  });

  it("reports empty input and invalid JSON", () => {
    expect(parseJson("   ")).toEqual({
      ok: false,
      error: "Paste some JSON to get started.",
      line: null,
      column: null,
    });
    const failure = parseJson('{\n  "a": }');
    expect(failure.ok).toBe(false);
    if (!failure.ok) {
      expect(failure.error.length).toBeGreaterThan(0);
      expect(failure.line).toBe(2);
      expect(failure.column).toBe(8);
    }
    const trailingComma = parseJson("[1, 2,]");
    expect(trailingComma.ok).toBe(false);
    if (!trailingComma.ok) {
      expect(trailingComma.line).toBe(1);
      expect(trailingComma.column).toBe(7);
    }
    const truncated = parseJson('{"a": ');
    expect(truncated.ok).toBe(false);
    if (!truncated.ok) {
      expect(truncated.line).toBe(1);
      expect(truncated.column).toBe(7);
    }
  });

  it("formats with spaces, tabs and sorted keys", () => {
    const input = '{"b":1,"a":{"d":2,"c":3},"list":[3,{"z":1,"y":2}]}';
    const twoSpaces = formatJson(input, { indent: 2 });
    expect(twoSpaces.ok).toBe(true);
    if (twoSpaces.ok) {
      expect(twoSpaces.output).toBe(
        '{\n  "b": 1,\n  "a": {\n    "d": 2,\n    "c": 3\n  },\n  "list": [\n    3,\n    {\n      "z": 1,\n      "y": 2\n    }\n  ]\n}',
      );
    }

    const sorted = formatJson(input, { indent: 2, sortKeys: true });
    expect(sorted.ok).toBe(true);
    if (sorted.ok) {
      expect(sorted.output).toBe(
        '{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1,\n  "list": [\n    3,\n    {\n      "y": 2,\n      "z": 1\n    }\n  ]\n}',
      );
    }

    const tabs = formatJson('{"a":1}', { indent: "\t" });
    expect(tabs).toEqual({ ok: true, output: '{\n\t"a": 1\n}' });
  });

  it("minifies JSON", () => {
    expect(minifyJson('{ "a" : [ 1, 2 ], "b": true }')).toEqual({ ok: true, output: '{"a":[1,2],"b":true}' });
    const bad = minifyJson("{oops}");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.length).toBeGreaterThan(0);
  });

  it("passes through format errors", () => {
    const result = formatJson("[1,");
    expect(result.ok).toBe(false);
  });

  it("sorts values recursively without mutating arrays", () => {
    const sorted = sortJsonValue({ b: [{ z: 1, a: 2 }], a: null });
    expect(Object.keys(sorted as Record<string, unknown>)).toEqual(["a", "b"]);
    expect(formatJsonValue(sorted, 2)).toBe('{\n  "a": null,\n  "b": [\n    {\n      "a": 2,\n      "z": 1\n    }\n  ]\n}');
  });
});

describe("Base64 encoding and decoding", () => {
  it("encodes and decodes Unicode text", () => {
    const samples = ["", "Hello, world!", "Café ☕", "Toolarium 🚀 — 日本語", "line 1\nline 2"];
    for (const sample of samples) {
      const encoded = encodeBase64Text(sample);
      expect(decodeBase64Text(encoded)).toEqual({ ok: true, text: sample });
      expect(decodeBase64Text(encodeBase64Text(sample, true))).toEqual({ ok: true, text: sample });
    }
  });

  it("produces URL-safe output without + or /", () => {
    const input = "???>>>___~~~ÿÿÿ";
    const urlSafe = encodeBase64Text(input, true);
    expect(urlSafe).not.toMatch(/[+/=]/);
    expect(encodeBase64Text(input, false)).toMatch(/[+/=]/);
    expect(decodeBase64Text(urlSafe)).toEqual({ ok: true, text: input });
  });

  it("encodes raw bytes and decodes binary data", () => {
    const bytes = new Uint8Array([0, 1, 2, 253, 254, 255, 128, 64]);
    const encoded = bytesToBase64(bytes);
    const decoded = base64ToBytes(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(Array.from(decoded.bytes)).toEqual(Array.from(bytes));
    expect(bytesToBase64(new Uint8Array(0))).toBe("");
  });

  it("accepts standard, URL-safe, padded, unpadded and whitespace input", () => {
    expect(decodeBase64Text("SGVsbG8=")).toEqual({ ok: true, text: "Hello" });
    expect(decodeBase64Text("SGVsbG8")).toEqual({ ok: true, text: "Hello" });
    expect(decodeBase64Text("  SGVs\nbG8=  ")).toEqual({ ok: true, text: "Hello" });
    expect(decodeBase64Text("SGVsbG8")).toEqual({ ok: true, text: "Hello" });
    expect(base64ToBytes("")).toEqual({ ok: true, bytes: new Uint8Array(0) });
    expect(decodeBase64Text("5pel5pys6Kqe")).toEqual({ ok: true, text: "日本語" });
    expect(base64ToBytes("-_8")).toEqual({ ok: true, bytes: new Uint8Array([0xfb, 0xff]) });
  });

  it("rejects invalid Base64", () => {
    const invalidChar = decodeBase64Text("not base64!!");
    expect(invalidChar.ok).toBe(false);
    if (!invalidChar.ok) expect(invalidChar.error).toContain("outside the Base64 alphabet");

    const incomplete = decodeBase64Text("A");
    expect(incomplete.ok).toBe(false);
    if (!incomplete.ok) expect(incomplete.error).toContain("incomplete");

    const badPadding = base64ToBytes("SG=VsbG8");
    expect(badPadding.ok).toBe(false);
    if (!badPadding.ok) expect(badPadding.error).toContain("padding");

    const binary = decodeBase64Text(bytesToBase64(new Uint8Array([0xff, 0xfe, 0xfd])));
    expect(binary.ok).toBe(false);
    if (!binary.ok) expect(binary.error).toContain("binary data");
  });
});
