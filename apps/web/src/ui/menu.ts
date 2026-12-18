import { LimitError, MigrateError } from "../store.ts";
import type { App } from "./app.ts";
import { button, download, h } from "./dom.ts";

export function renderMenu(app: App): HTMLElement {
  const { store, session } = app;
  const select = h("select", { attrs: { id: "list-select" } });
  for (const l of store.doc.lists) {
    const o = h("option", { text: l.name || "Untitled list", attrs: { value: l.id } });
    o.selected = l.id === session.list.id;
    select.append(o);
  }
  select.addEventListener("change", () => {
    const list = store.get(select.value);
    if (list) app.open(list);
  });

  const file = h("input", { attrs: { type: "file", accept: ".json,application/json", id: "restore-file", hidden: "" } });
  file.addEventListener("change", async () => {
    const chosen = file.files?.[0];
    file.value = "";
    if (!chosen) return;
    try {
      const { added, replaced } = store.importBackup(await chosen.text());
      app.say(`Restored ${added + replaced} list${added + replaced === 1 ? "" : "s"}.`);
      const current = store.get(session.list.id);
      app.open(current ?? store.doc.lists[0] ?? store.createList(""));
    } catch (e) {
      app.say(e instanceof MigrateError || e instanceof LimitError ? e.message : "That file couldn't be read.");
    }
  });

  const newList = (): void => {
    try {
      app.open(store.createList(""));
    } catch (e) {
      app.say(e instanceof LimitError ? e.message : "Couldn't make a new list.");
    }
  };
  const backup = (): void => download(`matters-more-backup-${app.env.now().slice(0, 10)}.json`, "application/json", store.exportBackup());

  const confirmBox = (): HTMLElement | null => {
    if (app.confirm === null) return null;
    const all = app.confirm === "all";
    return h(
      "div",
      { class: "confirm", attrs: { role: "group", "aria-label": "Confirm delete" } },
      h("p", { text: all ? "Delete all your lists from this browser? This can't be undone, and we have no copy." : "Delete this list from this browser? This can't be undone, and we have no copy." }),
      h(
        "div",
        { class: "row" },
        button("Download first", backup),
        button("Delete", () => {
          if (all) store.removeAll();
          else store.remove(session.list.id);
          app.confirm = null;
          app.open(store.doc.lists[0] ?? store.createList(""));
        }, { class: "danger" }),
        button("Cancel", () => { app.confirm = null; app.render(); }),
      ),
    );
  };

  return h(
    "section",
    { attrs: { "aria-labelledby": "lists-h" } },
    h("h2", { attrs: { id: "lists-h" }, text: "Your lists" }),
    h("label", { attrs: { for: "list-select" }, text: "Open a list" }),
    select,
    h("div", { class: "row" }, button("New list", newList), button("Delete this list", () => { app.confirm = "one"; app.render(); })),
    h("div", { class: "row" }, button("Download backup", backup), button("Restore", () => file.click()), file),
    h("div", { class: "row" }, button("Delete all lists", () => { app.confirm = "all"; app.render(); }, { class: "link" })),
    confirmBox(),
    h("p", { class: "hint", text: "Your lists are saved in this browser only. Clearing your browser data deletes them, and we can't get them back." }),
  );
}
