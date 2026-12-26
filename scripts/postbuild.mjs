#!/usr/bin/env node
/**
 * Next.js 16's static export writes RSC segment payloads as nested folders
 * (e.g. tools/__next.tools/__PAGE__.txt), but the client router requests them
 * as dotted files (tools/__next.tools.__PAGE__.txt). Without these aliases,
 * client-side navigation 404s and dynamic tool routes render blank.
 *
 * This script duplicates each __PAGE__.txt payload to the dotted filename the
 * router expects, after every `next build`.
 */
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");

if (!existsSync(out)) {
  console.error("[postbuild] No ./out directory found. Run `next build` first.");
  process.exit(1);
}

let aliases = 0;

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (entry.name !== "__PAGE__.txt") continue;

    const relativeDir = relative(out, dir);
    const parts = relativeDir ? relativeDir.split(sep) : [];
    const anchorIndex = parts.findIndex((part) => part.startsWith("__next."));
    if (anchorIndex === -1) continue;

    const parentDir = join(out, ...parts.slice(0, anchorIndex));
    const aliasParts = parts.slice(anchorIndex);
    const aliasName = `${aliasParts.join(".")}.__PAGE__.txt`;
    const target = join(parentDir, aliasName);
    if (resolve(target) === resolve(full)) continue;

    copyFileSync(full, target);
    aliases += 1;
  }
}

walk(out);

if (aliases === 0) {
  console.warn("[postbuild] No RSC segment payloads were found to alias.");
} else {
  console.log(`[postbuild] Created ${aliases} RSC segment aliases for static hosting.`);
}

// Sanity-check the known top-level aliases used by the header navigation.
const expected = ["tools/__next.tools.__PAGE__.txt", "about/__next.about.__PAGE__.txt"];
for (const file of expected) {
  const full = join(out, file);
  if (!existsSync(full) || statSync(full).size === 0) {
    console.error(`[postbuild] Missing expected RSC alias: out/${file}`);
    process.exit(1);
  }
}
