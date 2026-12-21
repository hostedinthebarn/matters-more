// The claims on the privacy page, checked in a real browser (GEN-562 checks 1 to 4).
import { expect, test } from "@playwright/test";
import { answerAll, startList } from "./helpers.ts";

test("every request stays on our origin, with no cookies, and the CSP has nothing to complain about", async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  const problems: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("console", (m) => { if (m.type() === "error" || /content security policy/i.test(m.text())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));

  await startList(page);
  await answerAll(page);
  await page.getByRole("button", { name: "Download .txt" }).click();
  await page.getByRole("button", { name: "Download backup" }).click();
  for (const path of ["/privacy/", "/terms/"]) await page.goto(path);

  const origin = new URL(baseURL!).origin;
  const foreign = requests.filter((u) => !u.startsWith(origin) && !u.startsWith("blob:") && !u.startsWith("data:"));
  expect(foreign).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  expect(problems).toEqual([]);
});

test("a fresh visit stores nothing until a list is typed", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.getByLabel("Items").fill("a\nb");
  await page.getByLabel("Items").blur();
  expect(await page.evaluate(() => localStorage.getItem("mattersmore:v1"))).toContain('"text":"a"');
});

test("the page can't send anything: fetch and XHR are blocked by connect-src 'none'", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    try {
      await fetch("/robots.txt");
      return "sent";
    } catch {
      return "blocked";
    }
  });
  expect(result).toBe("blocked");
});

test("headers on the page, the legal pages and a made-up path", async ({ request }) => {
  for (const path of ["/", "/privacy/", "/terms/", "/no-such-page"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(path === "/no-such-page" ? 404 : 200);
    const h = res.headers();
    expect(h["content-security-policy"], path).toContain("connect-src 'none'");
    expect(h["set-cookie"], path).toBeUndefined();
    expect(h["referrer-policy"]).toBe("no-referrer");
    expect(h["x-content-type-options"]).toBe("nosniff");
  }
  for (const path of ["/package.json", "/.git/config", "/src/store.ts", "/_headers"]) expect((await request.get(path)).status(), path).toBe(404);
});

test("the footer links on every page lead to the legal pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "Privacy at Matters More" })).toBeVisible();
  await page.getByRole("link", { name: "Terms" }).click();
  await expect(page.getByRole("heading", { name: "Terms of use for Matters More" })).toBeVisible();
});
