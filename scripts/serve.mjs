#!/usr/bin/env node
/**
 * Tiny static file server that mimics GitHub Pages for the Toolarium export.
 * The site is a project page, so ./out is mounted at /toolarium/.
 *
 * Usage: npm run preview  (optionally: PORT=4000 npm run preview)
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../out", import.meta.url)));
const basePath = "/toolarium";
const port = Number(process.env.PORT || process.argv[2] || 3000);

if (!existsSync(join(root, "index.html"))) {
  console.error("No static export found in ./out. Run `npm run build` first, then `npm run preview`.");
  process.exit(1);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".bcmap": "application/octet-stream",
  ".pfb": "application/octet-stream",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".md": "text/markdown; charset=utf-8",
};

function sendFile(request, response, filePath, statusCode) {
  const stats = statSync(filePath);
  const extension = extname(filePath).toLowerCase();
  const isHtml = extension === ".html";
  const isHashedAsset = /[\\/]_next[\\/]static[\\/]/.test(filePath);

  response.writeHead(statusCode, {
    "Content-Type": MIME_TYPES[extension] ?? "application/octet-stream",
    "Content-Length": stats.size,
    "Cache-Control": isHashedAsset
      ? "public, max-age=31536000, immutable"
      : isHtml
        ? "no-cache"
        : "public, max-age=3600",
  });

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  const stream = createReadStream(filePath);
  stream.on("error", () => {
    if (!response.headersSent) response.writeHead(500);
    response.end();
  });
  stream.pipe(response);
}

function sendNotFound(request, response) {
  const notFoundPage = join(root, "404.html");
  if (existsSync(notFoundPage)) {
    sendFile(request, response, notFoundPage, 404);
    return;
  }
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("404 — Not Found");
}

function resolveRequest(rawUrl) {
  const base = "http://localhost";
  let url;
  try {
    url = new URL(rawUrl ?? "/", base);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/" || pathname === basePath) {
      return { redirect: `${basePath}/${url.search}` };
    }
    if (!pathname.startsWith(`${basePath}/`)) {
      return { outside: true };
    }

    const relativePath = pathname.slice(basePath.length);
    const relative = normalize(relativePath).replace(/^([/\\])+/, "");
    const target = resolve(root, relative);
    if (target !== root && !target.startsWith(root + sep)) return null;
    return { pathname, search: url.search, target };
  } catch {
    return null;
  }
}

const server = createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, {
      Allow: "GET, HEAD",
      "Content-Type": "text/plain; charset=utf-8",
    });
    response.end("Method Not Allowed");
    return;
  }

  const resolved = resolveRequest(request.url);
  if (!resolved) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  if ("redirect" in resolved) {
    response.writeHead(308, { Location: resolved.redirect });
    response.end();
    return;
  }

  if ("outside" in resolved) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(`Not Found — Toolarium lives at ${basePath}/`);
    return;
  }

  const { pathname, search, target } = resolved;

  if (!existsSync(target)) {
    sendNotFound(request, response);
    return;
  }

  const stats = statSync(target);

  if (stats.isDirectory()) {
    // Mirror GitHub Pages: directories are served with a trailing slash.
    if (!pathname.endsWith("/")) {
      response.writeHead(308, { Location: `${pathname}/${search}` });
      response.end();
      return;
    }
    const indexFile = join(target, "index.html");
    if (existsSync(indexFile)) {
      sendFile(request, response, indexFile, 200);
    } else {
      sendNotFound(request, response);
    }
    return;
  }

  if (stats.isFile()) {
    sendFile(request, response, target, 200);
    return;
  }

  sendNotFound(request, response);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Try: PORT=${port + 1} npm run preview`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(port, () => {
  console.log(`Toolarium preview running at http://localhost:${port}${basePath}/`);
  console.log("Serving ./out mounted at /toolarium (press Ctrl+C to stop)");
});
