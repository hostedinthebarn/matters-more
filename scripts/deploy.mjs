// Deploy the page: build dist/, run the publish gate on exactly what ships, then upload dist/ (never the repo
// root) as Workers static assets on the host named in apps/web/config.json (site.origin), so nothing about the
// site is hard-coded here.
// Usage: node scripts/deploy.mjs [--noindex] [--dry-run]
//   --noindex  build as if before the launch day: every page noindex, robots.txt disallows all (a hidden deploy)
//   --dry-run  everything except the upload (wrangler checks the config); CI runs this
// A real deploy ends with scripts/verify.mjs, the check from outside. Merging to main runs this in CI (ci.yml).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "../apps/web/build.mjs";
import { verify } from "./verify.mjs";

const root = path.join(import.meta.dirname, "..");
const args = new Set(process.argv.slice(2));
const config = JSON.parse(fs.readFileSync(path.join(root, "apps", "web", "config.json"), "utf8"));
const host = new URL(config.site.origin).host;

const { launched, outDir } = await build(args.has("--noindex") ? { now: new Date(0) } : {});
console.log(`built ${outDir} (${launched ? "launched: indexable" : "noindex"})`);

const run = (cmd, cmdArgs) => execFileSync(cmd, cmdArgs, { cwd: root, stdio: "inherit" });
run(process.execPath, [path.join(root, "scripts", "check-publish.mjs"), outDir]);
run("npx", ["--no-install", "wrangler", "deploy", "--domain", host, ...(args.has("--dry-run") ? ["--dry-run"] : [])]);
if (!args.has("--dry-run")) await verify(outDir, config.site.origin);
