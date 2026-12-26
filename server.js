#!/usr/bin/env node
// Zero-dependency local preview server for Tinoc Website.
// Works out of the box with Node.js, Bun, and Deno 2:
//   node server.js
//   bun server.js
//   deno run --allow-net --allow-read server.js

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

function readEnv(key, fallback) {
  try {
    return (typeof process !== "undefined" && process.env && process.env[key]) || fallback;
  } catch {
    return fallback;
  }
}

const PORT = Number(readEnv("PORT", "8080"));
const HOST = readEnv("HOST", "127.0.0.1");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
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

function sendFile(res, filePath, statusCode = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("500 Internal Server Error\n");
      return;
    }
    res.writeHead(statusCode, {
      "Content-Type": contentType,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0"
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let safePath;
  try {
    safePath = decodeURIComponent(urlPath);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("400 Bad Request\n");
    return;
  }

  if (safePath === "/") safePath = "/index.html";

  const candidate = path.resolve(ROOT, "." + safePath);
  if (!candidate.startsWith(ROOT + path.sep) && candidate !== ROOT) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("403 Forbidden\n");
    return;
  }

  fs.stat(candidate, (err, stats) => {
    if (!err && stats.isFile()) {
      sendFile(res, candidate, 200);
      return;
    }

    if (!err && stats.isDirectory()) {
      const indexFile = path.join(candidate, "index.html");
      if (fs.existsSync(indexFile)) {
        sendFile(res, indexFile, 200);
        return;
      }
    }

    const withHtml = candidate + ".html";
    if (fs.existsSync(withHtml) && fs.statSync(withHtml).isFile()) {
      sendFile(res, withHtml, 200);
      return;
    }

    const notFoundPage = path.join(ROOT, "404.html");
    if (fs.existsSync(notFoundPage)) {
      sendFile(res, notFoundPage, 404);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found\n");
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Tinoc website running at http://${HOST}:${PORT}`);
  console.log("Cache-Control: no-store enabled (fresh assets on every reload).");
});
