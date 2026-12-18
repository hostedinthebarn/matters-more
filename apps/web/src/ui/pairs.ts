import type { App } from "./app.ts";
import { button, h } from "./dom.ts";

export function renderPairs(app: App): HTMLElement {
  const { session } = app;
  const pair = session.pair();
  if (!pair) return h("section", {}, h("h2", { attrs: { tabindex: "-1" }, text: "Nothing to compare yet" }), button("Edit list", () => app.go("edit")));
  const [a, b] = pair;
  const answered = session.answered();
  const left = session.remaining();
  const bar = h("progress", { attrs: { max: String(answered + left), value: String(answered), "aria-label": "Progress" } });

  return h(
    "section",
    { attrs: { "aria-labelledby": "pair-h" } },
    h("h2", { attrs: { id: "pair-h", tabindex: "-1" }, text: "Which matters more?" }),
    h(
      "div",
      { class: "pair" },
      button(a.text, () => app.answer(a.id), { class: "pick", key: "←" }),
      button(b.text, () => app.answer(b.id), { class: "pick", key: "→" }),
    ),
    h("div", { class: "row center" }, button("About the same", () => app.answer(null), { key: "↓" }), button("Undo", () => app.undo(), { disabled: !session.canUndo(), key: "Backspace" })),
    bar,
    h("p", { text: `${answered} answered. ${left} question${left === 1 ? "" : "s"} could still change the order.` }),
    h("div", { class: "row center" }, button("See the ranking so far", () => app.go("results")), button("Edit list", () => app.go("edit"))),
  );
}
