import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeProject } from "./lib/analyzer.js";
import { exportMarkdown } from "./lib/exporter.js";

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);
const rootDir = path.resolve(currentDir, "..");
const publicDir = path.join(rootDir, "public");
const demoPath = path.join(rootDir, "data", "demo-project.json");
const BODY_LIMIT = 1_000_000;

const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"]
]);

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": [
    "default-src 'self'",
    "base-uri 'none'",
    "connect-src 'self'",
    "font-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data:",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self'"
  ].join("; "),
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY"
};

function writeResponse(response, status, body, headers = {}) {
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    ...headers
  });
  response.end(body);
}

function writeJson(response, status, payload) {
  writeResponse(response, status, JSON.stringify(payload), {
    "Content-Type": "application/json; charset=utf-8"
  });
}

async function readJson(request) {
  const contentType = String(request.headers["content-type"] || "");
  if (!contentType.toLowerCase().startsWith("application/json")) {
    const error = new Error("Content-Type must be application/json.");
    error.status = 415;
    throw error;
  }

  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > BODY_LIMIT) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must contain valid JSON.");
    error.status = 400;
    throw error;
  }
}

async function serveStatic(pathname, response) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  let decoded;
  try {
    decoded = decodeURIComponent(requestedPath);
  } catch {
    writeJson(response, 400, { ok: false, error: "Malformed path." });
    return;
  }

  const absolutePath = path.resolve(publicDir, `.${decoded}`);
  const allowedPrefix = `${publicDir}${path.sep}`;
  if (absolutePath !== publicDir && !absolutePath.startsWith(allowedPrefix)) {
    writeJson(response, 403, { ok: false, error: "Path is outside the public directory." });
    return;
  }

  try {
    const body = await readFile(absolutePath);
    const contentType = MIME_TYPES.get(path.extname(absolutePath).toLowerCase())
      || "application/octet-stream";
    writeResponse(response, 200, body, { "Content-Type": contentType });
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "EISDIR") {
      writeJson(response, 404, { ok: false, error: "Not found." });
      return;
    }
    throw error;
  }
}

export function createServer() {
  return http.createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url || "/", "http://localhost");
      const pathname = requestUrl.pathname;

      if (request.method === "GET" && pathname === "/api/health") {
        writeJson(response, 200, {
          ok: true,
          app: "paper-creator-research-demo",
          version: "1.0.0",
          mode: "deterministic-local-baseline"
        });
        return;
      }

      if (request.method === "GET" && pathname === "/api/demo") {
        const demo = JSON.parse(await readFile(demoPath, "utf8"));
        writeJson(response, 200, { ok: true, project: demo });
        return;
      }

      if (request.method === "POST" && pathname === "/api/analyze") {
        const body = await readJson(request);
        try {
          const report = analyzeProject(body?.project);
          writeJson(response, 200, { ok: true, report });
        } catch (error) {
          if (error?.code === "VALIDATION_ERROR") {
            writeJson(response, 422, {
              ok: false,
              error: error.message,
              details: error.details
            });
            return;
          }
          throw error;
        }
        return;
      }

      if (request.method === "POST" && pathname === "/api/export/markdown") {
        const body = await readJson(request);
        if (!body?.report?.project) {
          writeJson(response, 422, {
            ok: false,
            error: "A completed report is required."
          });
          return;
        }
        const markdown = exportMarkdown(body.report);
        writeResponse(response, 200, markdown, {
          "Content-Disposition": "attachment; filename=\"paper-creator-report.md\"",
          "Content-Type": "text/markdown; charset=utf-8"
        });
        return;
      }

      if (pathname.startsWith("/api/")) {
        writeJson(response, 404, { ok: false, error: "API route not found." });
        return;
      }

      if (!["GET", "HEAD"].includes(request.method || "")) {
        writeJson(response, 405, { ok: false, error: "Method not allowed." });
        return;
      }

      await serveStatic(pathname, response);
    } catch (error) {
      const status = Number(error?.status) || 500;
      const message = status >= 500 ? "Internal server error." : error.message;
      writeJson(response, status, { ok: false, error: message });
    }
  });
}

export function startServer(options = {}) {
  const host = options.host || process.env.HOST || "127.0.0.1";
  const port = Number(options.port || process.env.PORT || 4173);
  const server = createServer();
  server.listen(port, host, () => {
    process.stdout.write(`Paper Creator Research Demo: http://${host}:${port}\n`);
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  startServer();
}
