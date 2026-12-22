// Builds the site into a temp folder at chosen moments and checks the launch flip, the headers the privacy
// text depends on (GEN-562), and that nothing in the output loads from another origin.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { build, readConfig } from "../build.mjs";

const config = readConfig();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mm-build-"));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));
const read = (dir: string, f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const PAGES = ["index.html", "privacy/index.html", "terms/index.html"];

async function at(name: string, iso: string, lastUpdated = "22 December 2026") {
  const outDir = path.join(tmp, name);
  const cfg = { ...config, legal: { lastUpdated } };
  await build({ outDir, now: new Date(iso), config: cfg });
  return outDir;
}

describe("before the launch day (Texas time)", () => {
  it("hides every surface: noindex on every page, X-Robots-Tag, robots.txt disallow, no sitemap", async () => {
    const dir = await at("before", "2026-12-22T05:59:00Z");
    for (const p of PAGES) expect(read(dir, p)).toContain('<meta name="robots" content="noindex">');
    expect(read(dir, "_headers")).toContain("X-Robots-Tag: noindex");
    expect(read(dir, "robots.txt")).toBe("User-agent: *\nDisallow: /\n");
    expect(fs.existsSync(path.join(dir, "sitemap.xml"))).toBe(false);
  });
  it("builds with the placeholder date, since the page is noindex", async () => {
    const dir = await at("before-nodate", "2026-12-21T12:00:00Z", "");
    expect(read(dir, "privacy/index.html")).toContain("Last updated: [date]");
  });
});

describe("from the launch day", () => {
  it("is indexable: no noindex, robots allows and names the sitemap from config, sitemap lists the pages", async () => {
    const dir = await at("after", "2026-12-22T06:00:00Z");
    for (const p of PAGES) {
      expect(read(dir, p)).not.toContain("noindex");
      expect(read(dir, p)).not.toContain("<!--ROBOTS-->");
    }
    expect(read(dir, "_headers")).not.toContain("X-Robots-Tag");
    expect(read(dir, "robots.txt")).toBe(`User-agent: *\nAllow: /\nSitemap: ${config.site.origin}/sitemap.xml\n`);
    const sitemap = read(dir, "sitemap.xml");
    for (const p of ["/", "/privacy/", "/terms/"]) expect(sitemap).toContain(`<loc>${config.site.origin}${p}</loc>`);
    expect(read(dir, "privacy/index.html")).toContain("Last updated: 22 December 2026");
    expect(read(dir, "terms/index.html")).toContain("Last updated: 22 December 2026");
  });
  it("refuses to build with 'Last updated' unset once the day has come", async () => {
    await expect(at("after-nodate", "2026-12-22T06:00:00Z", "")).rejects.toThrow(/legal\.lastUpdated/);
  });
});

describe("what the privacy text relies on (GEN-562)", () => {
  it("serves the strict CSP, and the standard headers", async () => {
    const h = read(await at("headers", "2027-01-05T00:00:00Z"), "_headers");
    for (const part of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "connect-src 'none'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'"]) {
      expect(h).toContain(part);
    }
    expect(h).toContain("Strict-Transport-Security:");
    expect(h).toContain("X-Content-Type-Options: nosniff");
    expect(h).toContain("Referrer-Policy: no-referrer");
    // GEN-569: Cloudflare leaves a no-transform response alone, so it injects no Web Analytics beacon,
    // Rocket Loader or email obfuscation into the pages (the zone keeps Web Analytics for other hosts)
    expect(h).toMatch(/^\s*Cache-Control: [^\n]*\bno-transform\b/m);
  });
  it("loads nothing from another origin: no external script, style, image, font, frame or import", async () => {
    const dir = await at("origin", "2027-01-05T00:00:00Z");
    for (const p of PAGES) {
      const html = read(dir, p);
      expect(html).not.toMatch(/<(script|img|iframe|link|source|embed|object)\b[^>]*(src|href)="(https?:)?\/\//i);
      expect(html).not.toMatch(/<style\b|\sstyle=|\son[a-z]+=/i);
    }
    expect(read(dir, "styles.css")).not.toMatch(/url\(\s*["']?(https?:)?\/\/|@import/i);
    const js = read(dir, "app.js");
    for (const banned of ["document.cookie", "XMLHttpRequest", "fetch(", "sendBeacon", "WebSocket", "EventSource"]) expect(js).not.toContain(banned);
  });
  it("has no Worker script and no cookies, analytics or injected scripts in the output", async () => {
    const dir = await at("clean", "2027-01-05T00:00:00Z");
    const all = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => fs.statSync(path.join(dir, f)).isFile());
    expect(all).not.toContain("_worker.js");
    for (const f of all) expect(read(dir, f)).not.toMatch(/cloudflareinsights|beacon\.min\.js|google-analytics|googletagmanager|set-cookie/i);
    const wrangler = fs.readFileSync(path.join(import.meta.dirname, "..", "..", "..", "wrangler.toml"), "utf8");
    expect(wrangler).not.toMatch(/^\s*main\s*=/m);
    expect(wrangler).not.toMatch(/observability|run_worker_first/);
  });
  it("shows the footer links to /privacy/ and /terms/ on every page", async () => {
    const dir = await at("footer", "2027-01-05T00:00:00Z");
    for (const p of PAGES) {
      expect(read(dir, p)).toContain('<a href="/privacy/">Privacy</a>');
      expect(read(dir, p)).toContain('<a href="/terms/">Terms</a>');
    }
  });
});
