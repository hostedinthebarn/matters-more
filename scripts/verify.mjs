// The outside check after a deploy (Gary's deploy rule 3), run by scripts/deploy.mjs once the upload finishes:
//   1. every page and file in the build answers 200 with exactly the bytes that were built (robots.txt: ends with them);
//   2. a made-up path answers 404, so a 404 below means something;
//   3. source, config and secret paths answer 404 or 403.
// The file list comes from the build itself, so a new page is checked without anyone adding it here.
// Usage: node scripts/verify.mjs [build-dir] [origin]   (defaults: dist, and site.origin in apps/web/config.json)
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.join(import.meta.dirname, "..");

export const SENSITIVE = ["/package.json", "/package-lock.json", "/wrangler.toml", "/README.md", "/CLAUDE.md", "/.env",
  "/.dev.vars", "/.git/config", "/_headers", "/src/store.ts", "/apps/web/config.json", "/scripts/deploy.mjs"];

/** The address each built file is served at: /privacy/index.html is /privacy/. Cloudflare's _headers isn't served. */
export function servedPaths(dir) {
  return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !["_headers", "_redirects"].includes(e.name))
    .map((e) => path.join(e.parentPath, e.name))
    .map((file) => ({ file, url: "/" + path.relative(dir, file).split(path.sep).join("/").replace(/(^|\/)index\.html$/, "$1") }));
}

/** Every problem found, as a list of lines. Empty means the site is right. */
export async function problems({ dir, origin, sensitive = SENSITIVE, get = fetch }) {
  const base = new URL(origin);
  if (!["http:", "https:"].includes(base.protocol)) throw new Error(`origin must be http(s): ${origin}`);
  // Built file names and config values reach the request address, so encode each path segment and pin the host:
  // a name can't change where the request goes.
  const ask = (p) => {
    const target = new URL(p.split("/").map((s) => encodeURIComponent(s)).join("/"), base.origin);
    if (target.origin !== base.origin) throw new Error(`refusing request outside ${base.origin}: ${p}`);
    return get(target, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  };
  const files = servedPaths(dir);
  if (files.length === 0) return [`no files in ${dir}: build first`];
  const real = files.map(async ({ file, url }) => {
    const res = await ask(url);
    if (res.status !== 200) return `${url}: ${res.status} (want 200)`;
    const live = Buffer.from(await res.arrayBuffer());
    const built = fs.readFileSync(file);
    // Cloudflare's managed robots.txt puts its own rules above ours, so ours must be the end of that file.
    const same = url === "/robots.txt" ? live.subarray(-built.length).equals(built) : live.equals(built);
    return same ? null : `${url}: 200, but not the version just built`;
  });
  const hidden = [`/made-up-${Date.now()}`, ...sensitive].map(async (p) => {
    const { status } = await ask(p);
    return status === 404 || status === 403 ? null : `${p}: ${status} (want 404 or 403)`;
  });
  return (await Promise.all([...real, ...hidden])).filter((line) => line !== null);
}

/** Check, and give a fresh deploy up to about a minute to reach the edge before calling it a failure. */
export async function verify(dir, origin, { tries = 12, waitMs = 5000 } = {}) {
  let bad = [];
  for (let i = 0; i < tries; i++) {
    if (i > 0) await new Promise((done) => setTimeout(done, waitMs));
    bad = await problems({ dir, origin }).catch((e) => [`request failed: ${e.message}`]);
    if (bad.length === 0) {
      console.log(`verify: ${origin} serves this build, and source and config paths are not reachable`);
      return;
    }
  }
  throw new Error(`verify failed at ${origin}:\n  ${bad.join("\n  ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = JSON.parse(fs.readFileSync(path.join(root, "apps", "web", "config.json"), "utf8"));
  await verify(path.resolve(process.argv[2] ?? path.join(root, "dist")), process.argv[3] ?? config.site.origin);
}
