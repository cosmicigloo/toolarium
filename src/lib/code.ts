/* ------------------------------------------------------------------ */
/* JSON formatting & validation                                       */
/* ------------------------------------------------------------------ */

export type JsonIndent = 2 | 4 | "\t";

export type JsonParseResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string; line: number | null; column: number | null };

function lineColumnAt(input: string, pos: number): { line: number; column: number } {
  const limit = Math.min(Math.max(pos, 0), input.length);
  let line = 1;
  let column = 1;
  for (let i = 0; i < limit; i += 1) {
    if (input[i] === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

/**
 * Find the offset of the first JSON syntax error. Newer V8 versions no longer
 * include a position in JSON.parse messages, so we scan the input ourselves to
 * keep line/column hints working in every browser.
 */
function findJsonErrorPosition(input: string): number | null {
  const length = input.length;
  let i = 0;
  let errorPos: number | null = null;

  const fail = (pos = i): false => {
    if (errorPos === null) errorPos = Math.min(Math.max(pos, 0), length);
    return false;
  };
  const isWhitespace = (char: string) => char === " " || char === "\t" || char === "\n" || char === "\r";
  const skipWhitespace = () => {
    while (i < length && isWhitespace(input[i])) i += 1;
  };

  function parseString(): boolean {
    i += 1; // opening quote
    while (i < length) {
      const char = input[i];
      if (char === '"') {
        i += 1;
        return true;
      }
      if (char === "\\") {
        const escape = input[i + 1];
        if (escape === undefined) return fail(i);
        if (escape === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(input.slice(i + 2, i + 6))) return fail(i);
          i += 6;
          continue;
        }
        if (!'"\\/bfnrt'.includes(escape)) return fail(i);
        i += 2;
        continue;
      }
      if (char.charCodeAt(0) < 0x20) return fail(i);
      i += 1;
    }
    return fail(length);
  }

  function parseNumber(): boolean {
    const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(input.slice(i));
    if (!match) return fail(i);
    i += match[0].length;
    return true;
  }

  function parseLiteral(literal: string): boolean {
    if (input.startsWith(literal, i)) {
      i += literal.length;
      return true;
    }
    return fail(i);
  }

  function parseArray(): boolean {
    i += 1; // [
    skipWhitespace();
    if (input[i] === "]") {
      i += 1;
      return true;
    }
    while (i < length) {
      if (!parseValue()) return false;
      skipWhitespace();
      if (input[i] === ",") {
        i += 1;
        skipWhitespace();
        if (input[i] === "]") return fail(i);
        continue;
      }
      if (input[i] === "]") {
        i += 1;
        return true;
      }
      return fail(i);
    }
    return fail(length);
  }

  function parseObject(): boolean {
    i += 1; // {
    skipWhitespace();
    if (input[i] === "}") {
      i += 1;
      return true;
    }
    while (i < length) {
      skipWhitespace();
      if (input[i] !== '"') return fail(i);
      if (!parseString()) return false;
      skipWhitespace();
      if (input[i] !== ":") return fail(i);
      i += 1;
      if (!parseValue()) return false;
      skipWhitespace();
      if (input[i] === ",") {
        i += 1;
        skipWhitespace();
        if (input[i] === "}") return fail(i);
        continue;
      }
      if (input[i] === "}") {
        i += 1;
        return true;
      }
      return fail(i);
    }
    return fail(length);
  }

  function parseValue(): boolean {
    skipWhitespace();
    if (i >= length) return fail(length);
    const char = input[i];
    if (char === "{") return parseObject();
    if (char === "[") return parseArray();
    if (char === '"') return parseString();
    if (char === "-" || (char >= "0" && char <= "9")) return parseNumber();
    if (char === "t") return parseLiteral("true");
    if (char === "f") return parseLiteral("false");
    if (char === "n") return parseLiteral("null");
    return fail(i);
  }

  const valid = parseValue();
  if (!valid) return errorPos;
  skipWhitespace();
  return i < length ? i : null;
}

function locateJsonError(input: string, message: string): { line: number | null; column: number | null } {
  const lineCol = /line (\d+) column (\d+)/i.exec(message);
  if (lineCol) return { line: Number(lineCol[1]), column: Number(lineCol[2]) };
  const posMatch = /position (\d+)/i.exec(message);
  if (posMatch) {
    return lineColumnAt(input, Math.min(Number(posMatch[1]), input.length));
  }
  const fallback = findJsonErrorPosition(input);
  return fallback === null ? { line: null, column: null } : lineColumnAt(input, fallback);
}

export function parseJson(input: string): JsonParseResult {
  if (!input.trim()) return { ok: false, error: "Paste some JSON to get started.", line: null, column: null };
  try {
    return { ok: true, value: JSON.parse(input) as unknown };
  } catch (error) {
    const raw = error instanceof Error ? error.message : "Invalid JSON.";
    const { line, column } = locateJsonError(input, raw);
    const cleaned = raw.replace(/^JSON\.parse:\s*/i, "").replace(/\s*\(line \d+ column \d+\)\s*$/i, "");
    return { ok: false, error: cleaned || "Invalid JSON.", line, column };
  }
}

export function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonValue(record[key]);
    }
    return sorted;
  }
  return value;
}

export function formatJsonValue(value: unknown, indent: JsonIndent = 2, sortKeys = false): string {
  const prepared = sortKeys ? sortJsonValue(value) : value;
  const spacing = indent === "\t" ? "\t" : indent;
  return JSON.stringify(prepared, null, spacing);
}

export type JsonFormatResult =
  | { ok: true; output: string }
  | { ok: false; error: string; line: number | null; column: number | null };

export function formatJson(input: string, options: { indent?: JsonIndent; sortKeys?: boolean } = {}): JsonFormatResult {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  return { ok: true, output: formatJsonValue(parsed.value, options.indent ?? 2, options.sortKeys ?? false) };
}

export function minifyJson(input: string): JsonFormatResult {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  return { ok: true, output: JSON.stringify(parsed.value) };
}

/* ------------------------------------------------------------------ */
/* Base64 (Unicode-safe, pure JS so it works in Node tests too)       */
/* ------------------------------------------------------------------ */

const B64_STANDARD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_URLSAFE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  const alphabet = urlSafe ? B64_URLSAFE : B64_STANDARD;
  const chunks: string[] = [];
  let chunk = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    chunk += alphabet[(triplet >> 18) & 63];
    chunk += alphabet[(triplet >> 12) & 63];
    chunk += i + 1 < bytes.length ? alphabet[(triplet >> 6) & 63] : "=";
    chunk += i + 2 < bytes.length ? alphabet[triplet & 63] : "=";
    if (chunk.length >= 8192) {
      chunks.push(chunk);
      chunk = "";
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks.join("");
}

export type Base64DecodeResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; error: string };

export function base64ToBytes(input: string): Base64DecodeResult {
  let cleaned = input.replace(/\s+/g, "");
  if (!cleaned) return { ok: true, bytes: new Uint8Array(0) };
  // Accept both standard and URL-safe alphabets for convenience.
  cleaned = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/=]*$/.test(cleaned)) {
    return { ok: false, error: "This isn’t valid Base64 — it contains characters outside the Base64 alphabet." };
  }
  const firstPad = cleaned.indexOf("=");
  if (firstPad !== -1 && (firstPad < cleaned.length - 2 || !/^={1,2}$/.test(cleaned.slice(firstPad)))) {
    return { ok: false, error: "This isn’t valid Base64 — padding can only appear at the end." };
  }
  const withoutPad = cleaned.replace(/=+$/, "");
  const remainder = withoutPad.length % 4;
  if (remainder === 1) {
    return { ok: false, error: "This Base64 text is incomplete — check that it wasn’t cut off." };
  }
  const padded = withoutPad + "=".repeat((4 - remainder) % 4);
  const lookup = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64_STANDARD.length; i += 1) lookup[B64_STANDARD.charCodeAt(i)] = i;

  const outputLength = (padded.length / 4) * 3 - (padded.endsWith("==") ? 2 : padded.endsWith("=") ? 1 : 0);
  const bytes = new Uint8Array(outputLength);
  let outIndex = 0;
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = lookup[padded.charCodeAt(i)];
    const c1 = lookup[padded.charCodeAt(i + 1)];
    const c2 = padded[i + 2] === "=" ? 0 : lookup[padded.charCodeAt(i + 2)];
    const c3 = padded[i + 3] === "=" ? 0 : lookup[padded.charCodeAt(i + 3)];
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      return { ok: false, error: "This isn’t valid Base64 — it contains invalid characters." };
    }
    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (outIndex < outputLength) bytes[outIndex++] = (triplet >> 16) & 255;
    if (outIndex < outputLength) bytes[outIndex++] = (triplet >> 8) & 255;
    if (outIndex < outputLength) bytes[outIndex++] = triplet & 255;
  }
  return { ok: true, bytes };
}

export function encodeBase64Text(text: string, urlSafe = false): string {
  return bytesToBase64(new TextEncoder().encode(text), urlSafe);
}

export type Base64TextResult = { ok: true; text: string } | { ok: false; error: string };

export function decodeBase64Text(input: string): Base64TextResult {
  const decoded = base64ToBytes(input);
  if (!decoded.ok) return decoded;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(decoded.bytes);
    return { ok: true, text };
  } catch {
    return {
      ok: false,
      error: "This Base64 decodes to binary data, not readable UTF-8 text. Try encoding/decoding files instead.",
    };
  }
}
