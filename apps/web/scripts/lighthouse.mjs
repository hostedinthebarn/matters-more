// Lighthouse on the built page, mobile profile. Run it by hand: `npm run lighthouse` (needs Chrome; set
// CHROME_PATH if it isn't found). It serves a fresh build on its own port and fails under the floors below.
import { spawn } from "node:child_process";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { readConfig } from "../build.mjs";
import { isLaunched } from "../src/launch.ts";

// Before the launch day every page is noindex on purpose, which the SEO category (rightly) marks down.
const FLOORS = { performance: 0.9, accessibility: 1, "best-practices": 0.95, ...(isLaunched(readConfig().launch, new Date()) ? { seo: 0.9 } : {}) };
const port = 4174;
const server = spawn(process.execPath, [new URL("./serve.mjs", import.meta.url).pathname], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-sandbox"] });
let failed = false;
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  for (const pathname of ["/", "/privacy/", "/terms/"]) {
    const result = await lighthouse(`http://127.0.0.1:${port}${pathname}`, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: Object.keys(FLOORS) });
    for (const [id, floor] of Object.entries(FLOORS)) {
      const score = result?.lhr.categories[id]?.score ?? 0;
      const ok = score >= floor;
      failed ||= !ok;
      console.log(`${ok ? "ok  " : "FAIL"} ${pathname} ${id}: ${Math.round(score * 100)} (floor ${Math.round(floor * 100)})`);
    }
  }
} finally {
  await chrome.kill();
  server.kill();
}
process.exit(failed ? 1 : 0);
