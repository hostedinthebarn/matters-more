import { fileStem, toCsv, toText } from "../export.ts";
import type { App } from "./app.ts";
import { button, download, h } from "./dom.ts";

export function renderResults(app: App): HTMLElement {
  const { session } = app;
  const rows = session.ranking();
  const settled = session.settled();
  const name = session.list.name;
  const stem = fileStem(name, "matters-more");
  const left = session.remaining();

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(toText(name, rows));
      app.say("Copied the ranking.");
    } catch {
      app.say("This browser wouldn't copy. Use Download instead.");
    }
  };

  return h(
    "section",
    { attrs: { "aria-labelledby": "res-h" } },
    h("h2", { attrs: { id: "res-h", tabindex: "-1" }, text: name ? `Your ranking: ${name}` : "Your ranking" }),
    h("p", {
      text: settled
        ? "Every pair is settled. The score runs 0 to 100, and a higher score matters more."
        : `This is the ranking so far, from your answers. ${left} question${left === 1 ? "" : "s"} could still change the order.`,
    }),
    h(
      "ol",
      { class: "ranking" },
      ...rows.map((r) => h("li", {}, h("span", { class: "text", text: r.text }), " ", h("span", { class: "score", text: `score ${r.score}` }))),
    ),
    h(
      "div",
      { class: "row" },
      button("Copy", () => void copy(), { class: "primary" }),
      button("Download .txt", () => download(`${stem}.txt`, "text/plain", toText(name, rows))),
      button("Download .csv", () => download(`${stem}.csv`, "text/csv", toCsv(rows))),
    ),
    h("div", { class: "row" }, settled ? null : button("Keep going", () => app.go("pairs"), { class: "primary" }), button("Edit list", () => app.go("edit"))),
  );
}
