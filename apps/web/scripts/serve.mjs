// Local static server for the e2e and Lighthouse runs: builds dist/, then serves it with the headers from
// dist/_headers, as Cloudflare would (including the trailing-slash redirect for /privacy). Not a deploy tool.
// Usage: node apps/web/scripts/serve.mjs   (PORT, default 4173; DIST, default dist; SKIP_BUILD=1 to reuse dist)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { build } from "../build.mjs";

const root = path.resolve(import.meta.dirname, "..", "..", "..");
const dist = path.resolve(process.env.DIST ?? path.join(root, "dist"));
const port = Number(process.env.PORT ?? 4173);
if (!process.env.SKIP_BUILD) await build({ outDir: dist });

const headers = Object.fromEntries(
  fs.readFileSync(path.join(dist, "_headers"), "utf8").split("\n").slice(1)
    .map((l) => l.trim()).filter(Boolean).map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]),
);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };

http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  let rel = decodeURIComponent(url.pathname);
  let file = path.join(dist, rel);
  if (!file.startsWith(dist + path.sep) && file !== dist) { res.writeHead(400).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!rel.endsWith("/")) { res.writeHead(308, { Location: `${rel}/` }).end(); return; }
    file = path.join(file, "index.html");
  } else if (!fs.existsSync(file) && fs.existsSync(path.join(file, "index.html"))) {
    res.writeHead(308, { Location: `${rel}/` }).end(); return;
  }
  const hidden = path.basename(file) === "_headers";
  if (hidden || !fs.existsSync(file)) { res.writeHead(404, { ...headers, "Content-Type": "text/plain" }).end("Not found"); return; }
  res.writeHead(200, { ...headers, "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serving ${dist} on http://127.0.0.1:${port}`));
