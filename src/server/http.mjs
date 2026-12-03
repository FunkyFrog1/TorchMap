import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { api } from "./api.mjs";
import { boardLayout } from "./board-layout.mjs";
const compress = promisify(gzip);
const webFiles = new Set([
  "app.js",
  "metric-time.js",
  "vendor/markdown-it.min.js",
  "canvas.js",
  "editor.js",
  "i18n.js",
  "interface.js",
  "storage.js",
  "themes.js",
  "project-monitor.js",
  "monitor-cache.js",
  "monitor-views.js",
  "monitor-chart.js",
  "styles/monitor.css",
  "index.html",
  "assets/torchmap-logo.svg",
  "assets/torchmap-mark.svg",
  "assets/torchmap-favicon.svg",
  "styles/base.css",
  "styles/controls.css",
  "styles/map.css",
  "styles/themes.css",
]);
async function readBody(request) {
  let size = 0;
  const chunks = [];
  for await (const c of request) {
    size += c.length;
    if (size > 6 * 1024 * 1024) throw Error("Request too large");
    chunks.push(c);
  }
  return size ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
}
export function service(store, src, { layoutRoot } = {}) {
  return http.createServer(async (req, res) => {
    const send = (code, type, content) => {
      res.writeHead(code, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(content);
    };
    try {
      if (
        !/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || "") ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host)
      )
        return send(403, "text/plain", "Loopback clients only");
      const url = new URL(req.url, "http://127.0.0.1");
      if (
        store.readOnly &&
        url.pathname === "/" &&
        !url.searchParams.has("project")
      ) {
        const [first] = await store.list();
        if (first) {
          url.searchParams.set("project", first.id);
          res.writeHead(302, { Location: "/" + url.search });
          return res.end();
        }
      }
      if (url.pathname.startsWith("/api/")) {
        if (layoutRoot && url.pathname === "/api/board-layout" &&
            ["GET", "PUT"].includes(req.method)) {
          const body = req.method === "PUT" ? await readBody(req) : null;
          return send(200, "application/json; charset=utf-8",
            JSON.stringify(await boardLayout(layoutRoot, store, url, req, res, body)));
        }
        if (store.readOnly && req.method !== "GET")
          return send(
            405,
            "application/json",
            JSON.stringify({ error: "Directory project is read-only" }),
          );
        if (req.method === "GET" && url.pathname === "/api/asset") {
          const l = await store.ledger(
            url.searchParams.get("project") || "default",
          );
          const a = await l.asset(url.searchParams.get("id"));
          return send(
            200,
            {
              md: "text/plain; charset=utf-8",
              png: "image/png",
              jpg: "image/jpeg",
            }[a.format],
            a.data,
          );
        }
        const body = req.method === "GET" ? null : await readBody(req);
        const action = () => api(store, url, req.method, body, req);
        const json = JSON.stringify(await (req.method === "GET" ? action() : store.write(action)));
        if (["/api/monitor", "/api/monitor-series"].includes(url.pathname) && json.length >= 2048) {
          res.setHeader("Vary", "Accept-Encoding");
          const acceptsGzip = (req.headers["accept-encoding"] ?? "").split(",").some(part => {
            const [encoding, quality] = part.trim().toLowerCase().split(/\s*;\s*/);
            return encoding === "gzip" && (quality === undefined || Number(quality.replace(/^q=/, "")) > 0);
          });
          if (acceptsGzip) {
            const compressed = await compress(json, { level: 1 });
            res.setHeader("Content-Encoding", "gzip");
            return send(200, "application/json; charset=utf-8", compressed);
          }
        }
        return send(200, "application/json; charset=utf-8", json);
      }
      const name = url.pathname.slice(1) || "index.html";
      if (
        req.method === "GET" &&
        (webFiles.has(name) ||
          ["core/graph.js", "core/routing.js"].includes(name))
      ) {
        const file = path.join(src, webFiles.has(name) ? "web" : "", "" + name);
        return send(
          200,
          {
            ".html": "text/html",
            ".js": "text/javascript",
            ".css": "text/css",
            ".svg": "image/svg+xml",
            ".json": "application/json",
          }[path.extname(name)] + "; charset=utf-8",
          await readFile(file),
        );
      }
      send(name === "favicon.ico" ? 204 : 404, "text/plain", "");
    } catch (e) {
      send(
        e.status ?? (e.code === "ENOENT" ? 404 : 400),
        "application/json; charset=utf-8",
        JSON.stringify({ error: e.message }),
      );
    }
  });
}
