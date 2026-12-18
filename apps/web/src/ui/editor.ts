import { countItems } from "../session.ts";
import type { App } from "./app.ts";
import { button, h } from "./dom.ts";

export function renderEditor(app: App): HTMLElement {
  const { session, limits } = app;
  const name = h("input", { attrs: { id: "list-name", type: "text", maxlength: String(limits.maxListNameLength), autocomplete: "off" } });
  name.value = session.list.name;
  const box = h("textarea", { attrs: { id: "items", rows: "10", "aria-describedby": "items-hint items-count", spellcheck: "false" } });
  box.value = session.itemsText();
  const count = h("p", { attrs: { id: "items-count" } });
  const note = h("p", { class: "note", attrs: { role: "status" } });

  const start = button("Start ranking", () => apply(true), { class: "primary" });
  const refresh = (): void => {
    const n = countItems(box.value, limits);
    count.textContent = `${n} item${n === 1 ? "" : "s"}${n < 2 ? ". You need at least two." : "."}`;
    start.disabled = n < 2;
  };
  const apply = (go: boolean): void => {
    app.store.rename(session.list.id, name.value);
    const result = session.setItemsFromText(box.value);
    box.value = session.itemsText();
    const bits = [
      result.duplicates && `${result.duplicates} repeated line${result.duplicates === 1 ? " was" : "s were"} left out.`,
      result.overCap && `${result.overCap} line${result.overCap === 1 ? " was" : "s were"} left out: a list holds up to ${limits.maxItems} items.`,
      result.truncated && `${result.truncated} line${result.truncated === 1 ? " was" : "s were"} cut to ${limits.maxTextLength} characters.`,
    ].filter(Boolean);
    note.textContent = bits.join(" ");
    refresh();
    if (go && result.count >= 2) app.go(session.settled() ? "results" : "pairs");
  };
  box.addEventListener("input", refresh);
  box.addEventListener("change", () => apply(false));
  name.addEventListener("change", () => app.store.rename(session.list.id, name.value));
  refresh();

  const answered = session.answered();
  const startLabel = answered > 0 ? "Save and keep ranking" : "Start ranking";
  start.textContent = startLabel;

  return h(
    "section",
    { attrs: { "aria-labelledby": "edit-h" } },
    h("h2", { attrs: { id: "edit-h", tabindex: "-1" }, text: "Your list" }),
    h("p", { attrs: { id: "items-hint" }, text: `One item per line. Paste a list if you have one. Up to ${limits.maxItems} items, ${limits.maxTextLength} characters each.` }),
    h("div", { class: "field" }, h("label", { attrs: { for: "list-name" }, text: "List name (optional)" }), name),
    h("div", { class: "field" }, h("label", { attrs: { for: "items" }, text: "Items" }), box),
    count,
    note,
    h(
      "div",
      { class: "row" },
      start,
      answered > 0 ? button("See the ranking so far", () => { apply(false); app.go("results"); }) : null,
    ),
    h("p", { class: "hint", text: "Adding an item keeps every answer you have given. Changing a line's wording makes it a new item. Removing a line drops only its own answers." }),
  );
}
