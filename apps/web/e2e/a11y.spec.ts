import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { startList } from "./helpers.ts";

const check = async (page: Page): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    test("list editor, pairs and results", async ({ page }) => {
      await page.goto("/");
      await check(page);
      await startList(page, ["a", "b", "c"], "x");
      await check(page);
      await page.getByRole("button", { name: "See the ranking so far" }).click();
      await check(page);
    });

    test("the delete confirmation and the save-refused banner", async ({ page }) => {
      await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("quota", "QuotaExceededError"); }; });
      await startList(page, ["a", "b"], "x");
      await page.getByRole("button", { name: "Delete this list" }).click();
      await check(page);
    });

    test("privacy and terms", async ({ page }) => {
      for (const path of ["/privacy/", "/terms/"]) {
        await page.goto(path);
        await check(page);
      }
    });
  });
}
