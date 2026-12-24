// The check from outside after a deploy: it must pass a right site and, more to the point, fail a wrong one.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { problems, servedPaths } from "../../../scripts/verify.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mm-verify-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
fs.mkdirSync(path.join(dir, "privacy"));
const SITE = { "/": "home", "/app.js": "code", "/privacy/": "privacy", "/robots.txt": "Allow: /" };
fs.writeFileSync(path.join(dir, "index.html"), "home");
fs.writeFileSync(path.join(dir, "app.js"), "code");
fs.writeFileSync(path.join(dir, "privacy", "index.html"), "privacy");
fs.writeFileSync(path.join(dir, "robots.txt"), "Allow: /");
fs.writeFileSync(path.join(dir, "_headers"), "/*");

type Site = Record<string, string | undefined>;
const serving = (site: Site, otherwise = 404) => async (url: string | URL | Request) => {
  const body = site[new URL(String(url)).pathname];
  return new Response(body ?? "nope", { status: body === undefined ? otherwise : 200 });
};
const check = (site: Site, otherwise?: number) =>
  problems({ dir, origin: "https://example.com", get: serving(site, otherwise) as typeof fetch });

describe("the check after a deploy", () => {
  it("asks for every built file except the headers file", () => {
    expect(servedPaths(dir).map((f) => f.url).sort()).toEqual(["/", "/app.js", "/privacy/", "/robots.txt"]);
  });
  it("passes a site that serves the build and nothing else", async () => {
    expect(await check(SITE)).toEqual([]);
  });
  it("fails a missing page and an old version", async () => {
    expect(await check({ ...SITE, "/": "last week", "/privacy/": undefined })).toEqual([
      "/: 200, but not the version just built", "/privacy/: 404 (want 200)"].sort());
  });
  it("allows Cloudflare's rules above ours in robots.txt, and nothing else there", async () => {
    expect(await check({ ...SITE, "/robots.txt": "# Cloudflare\nAllow: /" })).toEqual([]);
    expect(await check({ ...SITE, "/robots.txt": "Disallow: /" })).toEqual(["/robots.txt: 200, but not the version just built"]);
  });
  it("fails when a source file is reachable", async () => {
    expect(await check({ ...SITE, "/package.json": "{}" })).toEqual(["/package.json: 200 (want 404 or 403)"]);
  });
  it("fails a site that answers 200 for everything", async () => {
    expect((await check(SITE, 200)).some((line) => line.startsWith("/made-up-"))).toBe(true);
  });
});
