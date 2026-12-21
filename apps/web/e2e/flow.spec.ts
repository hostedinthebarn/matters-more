import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { ITEMS, answerAll, rankingText, startList } from "./helpers.ts";

test("type a list, answer, reload mid-way, still there, results, download", async ({ page }) => {
  await startList(page);
  await page.locator("button.pick").first().click();
  await page.locator("button.pick").nth(1).click();
  await expect(page.getByText("2 answered.")).toBeVisible();

  // Reload mid-way: the list, the name and both answers are still there.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Which matters more?" })).toBeVisible();
  await expect(page.getByText("2 answered.")).toBeVisible();
  await expect(page.locator("#list-select option:checked")).toHaveText("2027 goals");

  await answerAll(page);
  await expect(page.getByRole("heading", { name: "Your ranking: 2027 goals" })).toBeVisible();
  expect((await rankingText(page)).sort()).toEqual([...ITEMS].sort());
  await expect(page.getByText("Every pair is settled.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep going" })).toHaveCount(0);

  // After settling, a reload lands on the results.
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Your ranking/ })).toBeVisible();

  const order = await rankingText(page);
  const txt = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .txt" }).click();
  const txtFile = await txt;
  expect(txtFile.suggestedFilename()).toBe("2027-goals.txt");
  const text = await readFile((await txtFile.path()), "utf8");
  expect(text).toBe(`2027 goals\n\n${order.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n`);

  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .csv" }).click();
  const csvFile = await csv;
  expect(csvFile.suggestedFilename()).toBe("2027-goals.csv");
  const lines = (await readFile((await csvFile.path()), "utf8")).trim().split("\r\n");
  expect(lines[0]).toBe("rank,item,score");
  expect(lines).toHaveLength(ITEMS.length + 1);
});

test("copy puts the numbered ranking on the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await startList(page, ["one", "two"], "");
  await page.locator("button.pick").first().click();
  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied the ranking." })).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("1. one\n2. two\n");
});

test("keys: left and right answer, down is a tie, Backspace undoes", async ({ page }) => {
  await startList(page, ["a", "b", "c"], "keys");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("1 answered.")).toBeVisible();
  await page.keyboard.press("Backspace");
  await expect(page.getByText("0 answered.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("1 answered.")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 answered.")).toBeVisible();
});

test("a tie, undo, and the ranking so far with keep going", async ({ page }) => {
  await startList(page, ["a", "b", "c", "d"], "");
  await page.getByRole("button", { name: /^About the same/ }).click();
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(page.getByText("0 answered.")).toBeVisible();
  await page.locator("button.pick").first().click();
  await page.getByRole("button", { name: "See the ranking so far" }).click();
  await expect(page.getByText(/This is the ranking so far/)).toBeVisible();
  await page.getByRole("button", { name: "Keep going" }).click();
  await expect(page.getByRole("heading", { name: "Which matters more?" })).toBeVisible();
});

test("editing: adding an item keeps the answers", async ({ page }) => {
  await startList(page, ["a", "b", "c"], "");
  await page.locator("button.pick").first().click();
  await page.getByRole("button", { name: "Edit list" }).click();
  await page.getByLabel("Items").fill("a\nb\nc\nd");
  await page.getByRole("button", { name: "Save and keep ranking" }).click();
  await expect(page.getByText("1 answered.")).toBeVisible();
});

test("the start button needs two items, and repeats are left out", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Start ranking" })).toBeDisabled();
  await page.getByLabel("Items").fill("same\nSAME");
  await expect(page.getByText("1 item. You need at least two.")).toBeVisible();
  await page.getByLabel("Items").blur();
  await expect(page.getByText("1 repeated line was left out.")).toBeVisible();
});

test("items are shown as text, never as HTML", async ({ page }) => {
  await startList(page, ["<img src=x onerror=alert(1)>", "<b>bold</b>"], "");
  await expect(page.locator("button.pick").first()).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.locator("main img, main b")).toHaveCount(0);
});

test("lists menu: new list, switch, backup, delete all, restore", async ({ page }) => {
  await startList(page, ["a", "b"], "First");
  await page.getByRole("button", { name: "New list" }).click();
  await page.getByLabel("List name (optional)").fill("Second");
  await page.getByLabel("Items").fill("x\ny\nz");
  await page.getByRole("button", { name: "Start ranking" }).click();
  await expect(page.locator("#list-select option")).toHaveCount(2);

  await page.locator("#list-select").selectOption({ label: "First" });
  await expect(page.getByRole("heading", { name: "Which matters more?" })).toBeVisible();

  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup" }).click();
  const backup = await dl;
  expect(backup.suggestedFilename()).toMatch(/^matters-more-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const file = (await backup.path())!;
  expect(JSON.parse(await readFile(file, "utf8")).lists).toHaveLength(2);

  await page.getByRole("button", { name: "Delete all lists" }).click();
  await expect(page.getByText("Delete all your lists from this browser? This can't be undone, and we have no copy.")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#list-select option")).toHaveCount(1);
  await expect(page.getByLabel("Items")).toHaveValue("");

  await page.locator("#restore-file").setInputFiles(file);
  await expect(page.locator("#list-select option")).toHaveCount(3);
});

test("restore rejects a file that isn't a backup", async ({ page }) => {
  await page.goto("/");
  await page.locator("#restore-file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("nope") });
  await expect(page.getByRole("status").filter({ hasText: "That isn't a Matters More list file." })).toBeAttached();
});

test("delete this list asks first and can be cancelled", async ({ page }) => {
  await startList(page, ["a", "b"], "Keep me");
  await page.getByRole("button", { name: "Delete this list" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#list-select option")).toHaveText(["Keep me"]);
  await page.getByRole("button", { name: "Delete this list" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#list-select option")).toHaveText(["Untitled list"]);
});

test("a browser that refuses to save gets a banner, and the app still works", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await startList(page, ["a", "b"], "");
  await expect(page.getByRole("alert")).toHaveText("This browser isn't saving your list. Download it before you close the tab.");
  await page.locator("button.pick").first().click();
  await expect(page.getByRole("heading", { name: /^Your ranking/ })).toBeVisible();
});

test("blocked site data: the app starts and says so", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("isn't saving your list");
  await page.getByLabel("Items").fill("a\nb");
  await page.getByRole("button", { name: "Start ranking" }).click();
  await expect(page.getByRole("heading", { name: "Which matters more?" })).toBeVisible();
});

test("unreadable saved data is kept aside and said so", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("mattersmore:v1", "{broken");
      sessionStorage.setItem("seeded", "1");
    }
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("couldn't be read");
  expect(await page.evaluate(() => localStorage.getItem("mattersmore:v1:unreadable"))).toBe("{broken");
});
