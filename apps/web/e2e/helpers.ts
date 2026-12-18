import type { Page } from "@playwright/test";

export const ITEMS = ["Run a half marathon", "Learn to cook", "Read twelve books", "Save for a trip"];

/** Type a list and start ranking. */
export async function startList(page: Page, items: string[] = ITEMS, name = "2027 goals"): Promise<void> {
  await page.goto("/");
  await page.getByLabel("List name (optional)").fill(name);
  await page.getByLabel("Items").fill(items.join("\n"));
  await page.getByRole("button", { name: "Start ranking" }).click();
  await page.getByRole("heading", { name: "Which matters more?" }).waitFor();
}

/** Answer every question with the first button (the earlier item wins) until the results show. */
export async function answerAll(page: Page): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await page.getByRole("heading", { name: /^Your ranking/ }).isVisible()) return;
    await page.locator("button.pick").first().click();
  }
  throw new Error("never settled");
}

export async function rankingText(page: Page): Promise<string[]> {
  return page.locator("ol.ranking li .text").allTextContents();
}
