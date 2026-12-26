#!/usr/bin/env node
// Zero-dependency local preview server for Tinoc Website.
// Works out of the box with Node.js, Bun, and Deno 2:
//   node server.js
//   bun server.js
//   deno run --allow-net --allow-read server.js

import http from "node:http";
import fsp from "node:fs/promises";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fs.realpathSync(path.dirname(fileURLToPath(import.meta.url)));

function readEnv(key, fallback) {
  try {
    return (typeof process !== "undefined" && process.env && process.env[key]) || fallback;
  } catch {
    return fallback;
  }
}

const rawPort = Number(readEnv("PORT", "8080"));
const PORT = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 8080;
const HOST = readEnv("HOST", "127.0.0.1");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

const BLOCKED_FILES = new Set(["server.js", "package.json", "package-lock.json"]);

function noCacheHeaders(contentType, length) {
  const headers = {
    "Content-Type": contentType,
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0",
    "X-Content-Type-Options": "nosniff"
  };
  if (typeof length === "number") {
    headers["Content-Length"] = String(length);
  }
  return headers;
}

function sendText(res, statusCode, text, isHead = false) {
  const body = Buffer.from(text, "utf8");
  res.writeHead(statusCode, noCacheHeaders("text/plain; charset=utf-8", body.length));
  res.end(isHead ? undefined : body);
}

async function sendFile(res, filePath, statusCode = 200, isHead = false) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  try {
    const data = await fsp.readFile(filePath);
    res.writeHead(statusCode, noCacheHeaders(contentType, data.length));
    res.end(isHead ? undefined : data);
  } catch {
    sendText(res, 500, "500 Internal Server Error\n", isHead);
  }
}

async function safeResolve(candidate) {
  try {
    const real = await fsp.realpath(candidate);
    if (!real.startsWith(ROOT + path.sep) && real !== ROOT) {
      return null;
    }
    return real;
  } catch {
    return null;
  }
}

async function handleRequest(req, res) {
  const method = (req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.writeHead(405, {
      ...noCacheHeaders("text/plain; charset=utf-8"),
      Allow: "GET, HEAD"
    });
    res.end("405 Method Not Allowed\n");
    return;
  }

  const isHead = method === "HEAD";
  const rawUrl = (req.url || "/").split("#")[0].split("?")[0];
  let safePath;
  try {
    safePath = decodeURIComponent(rawUrl);
  } catch {
    sendText(res, 400, "400 Bad Request\n", isHead);
    return;
  }

  if (safePath.includes("\0")) {
    sendText(res, 400, "400 Bad Request\n", isHead);
    return;
  }

  if (safePath === "/") safePath = "/index.html";

  const segments = safePath.split("/").filter(Boolean);
  if (segments.some((seg) => seg.startsWith(".")) || (segments.length === 1 && BLOCKED_FILES.has(segments[0]))) {
    const notFoundPage = path.join(ROOT, "404.html");
    const resolved404 = await safeResolve(notFoundPage);
    if (resolved404) {
      await sendFile(res, resolved404, 404, isHead);
    } else {
      sendText(res, 404, "404 Not Found\n", isHead);
    }
    return;
  }

  const candidate = path.resolve(ROOT, "." + safePath);
  if (!candidate.startsWith(ROOT + path.sep) && candidate !== ROOT) {
    sendText(res, 403, "403 Forbidden\n", isHead);
    return;
  }

  const resolved = await safeResolve(candidate);
  if (resolved) {
    const stats = await fsp.stat(resolved);
    if (stats.isFile()) {
      await sendFile(res, resolved, 200, isHead);
      return;
    }
    if (stats.isDirectory()) {
      const idx = await safeResolve(path.join(resolved, "index.html"));
      if (idx) {
        const idxStats = await fsp.stat(idx);
        if (idxStats.isFile()) {
          await sendFile(res, idx, 200, isHead);
          return;
        }
      }
    }
  }

  const resolvedHtml = await safeResolve(candidate + ".html");
  if (resolvedHtml) {
    const htmlStats = await fsp.stat(resolvedHtml);
    if (htmlStats.isFile()) {
      await sendFile(res, resolvedHtml, 200, isHead);
      return;
    }
  }

  const resolved404 = await safeResolve(path.join(ROOT, "404.html"));
  if (resolved404) {
    await sendFile(res, resolved404, 404, isHead);
  } else {
    sendText(res, 404, "404 Not Found\n", isHead);
  }
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch(() => {
    if (!res.headersSent) {
      sendText(res, 500, "500 Internal Server Error\n", req.method === "HEAD");
    } else {
      res.end();
    }
  });
});

server.on("error", (err) => {
  console.error(`Server error: ${err.message}`);
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log(`Tinoc website running at http://${HOST}:${PORT}`);
  console.log("Cache-Control: no-store enabled (fresh assets on every reload).");
});
