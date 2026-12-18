// Build the site into dist/ (the only thing that is ever deployed). Reads config.json for the limits, the
// launch date and the origin. Usage: node apps/web/build.mjs [outDir]   (default: ../../dist from here)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import { isLaunched } from "./src/launch.ts";

const here = import.meta.dirname;
const NOINDEX = '<meta name="robots" content="noindex">';

export function readConfig() {
  return JSON.parse(fs.readFileSync(path.join(here, "config.json"), "utf8"));
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(full) : full.endsWith(".html") ? [full] : [];
  });
}

/** Build into outDir as of `now`. Before the launch day (Texas time, from config) everything is noindex. */
export async function build({ outDir = path.join(here, "..", "..", "dist"), now = new Date(), config = readConfig() } = {}) {
  const launched = isLaunched(config.launch, now);
  const lastUpdated = config.legal.lastUpdated;
  if (launched && !lastUpdated) {
    throw new Error('The launch date has passed: set legal.lastUpdated in apps/web/config.json (the legal pages say "Last updated: [date]").');
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(path.join(here, "public"), outDir, { recursive: true });

  await esbuild({
    entryPoints: [path.join(here, "src", "main.ts")],
    outfile: path.join(outDir, "app.js"),
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2022",
    define: { __LIMITS__: JSON.stringify(config.limits) },
    logLevel: "warning",
  });

  for (const file of htmlFiles(outDir)) {
    const html = fs.readFileSync(file, "utf8").replace("<!--ROBOTS-->", launched ? "" : NOINDEX).replaceAll("[date]", lastUpdated || "[date]");
    fs.writeFileSync(file, html);
  }

  const origin = config.site.origin;
  if (launched) {
    fs.writeFileSync(path.join(outDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
    const urls = ["/", "/privacy/", "/terms/"].map((p) => `  <url><loc>${origin}${p}</loc></url>`).join("\n");
    fs.writeFileSync(path.join(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  } else {
    fs.writeFileSync(path.join(outDir, "robots.txt"), "User-agent: *\nDisallow: /\n");
    const headers = path.join(outDir, "_headers");
    fs.appendFileSync(headers, "  X-Robots-Tag: noindex\n");
  }
  return { launched, outDir };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
  const { launched, outDir: out } = await build(outDir ? { outDir } : {});
  console.log(`built ${out} (${launched ? "launched: indexable" : "before launch: noindex"})`);
}
