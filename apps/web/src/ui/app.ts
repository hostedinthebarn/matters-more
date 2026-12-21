// The controller: holds the open list and the current screen, and redraws on every change.
import { Session } from "../session.ts";
import type { Store } from "../store.ts";
import type { Env, Limits, ListData } from "../types.ts";
import { renderEditor } from "./editor.ts";
import { renderMenu } from "./menu.ts";
import { renderPairs } from "./pairs.ts";
import { renderResults } from "./results.ts";

export type View = "edit" | "pairs" | "results";

export interface Shell {
  main: HTMLElement;
  menu: HTMLElement;
  banner: HTMLElement;
  status: HTMLElement;
}

export const SAVE_REFUSED = "This browser isn't saving your list. Download it before you close the tab.";

export class App {
  view: View = "edit";
  session: Session;
  /** Which delete confirmation the lists menu is showing. */
  confirm: "one" | "all" | null = null;
  readonly store: Store;
  readonly limits: Limits;
  readonly env: Env;
  readonly shell: Shell;
  #notice = "";

  constructor(store: Store, limits: Limits, env: Env, shell: Shell, notice = "") {
    this.store = store;
    this.limits = limits;
    this.env = env;
    this.shell = shell;
    this.#notice = notice;
    const newest = [...store.doc.lists].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0];
    this.session = this.#sessionFor(newest ?? store.createList(""));
    this.view = this.#startView();
  }

  #sessionFor(list: ListData): Session {
    return new Session(list, this.limits, this.env, () => {
      this.store.touch();
      this.#drawBanner();
    });
  }

  #startView(): View {
    const s = this.session;
    if (s.list.items.length < 2) return "edit";
    return s.settled() ? "results" : "pairs";
  }

  /** Open another list (or the one just made). */
  open(list: ListData): void {
    this.session = this.#sessionFor(list);
    this.confirm = null;
    this.view = this.#startView();
    this.render();
  }

  go(view: View): void {
    this.view = view;
    this.render();
  }

  say(message: string): void {
    this.shell.status.textContent = "";
    // A fresh text node each time, so a screen reader announces a repeat of the same message.
    requestAnimationFrame(() => {
      this.shell.status.textContent = message;
    });
  }

  #drawBanner(): void {
    const lines = [this.#notice, this.store.saving ? "" : SAVE_REFUSED].filter(Boolean);
    this.shell.banner.replaceChildren(...lines.map((l) => Object.assign(document.createElement("p"), { textContent: l })));
    this.shell.banner.hidden = lines.length === 0;
  }

  render(): void {
    this.#drawBanner();
    const body = this.view === "edit" ? renderEditor(this) : this.view === "pairs" ? renderPairs(this) : renderResults(this);
    this.shell.main.replaceChildren(body);
    this.shell.menu.replaceChildren(renderMenu(this));
    this.shell.main.querySelector<HTMLElement>("h2")?.focus();
  }

  /** Arrow keys, down for a tie, Backspace to undo: only on the pair screen. */
  key(event: KeyboardEvent): void {
    if (this.view !== "pairs" || event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const pair = this.session.pair();
    if (!pair) return;
    if (event.key === "ArrowLeft") this.answer(pair[0].id);
    else if (event.key === "ArrowRight") this.answer(pair[1].id);
    else if (event.key === "ArrowDown") this.answer(null);
    else if (event.key === "Backspace") this.undo();
    else return;
    event.preventDefault();
  }

  answer(winner: string | null): void {
    if (!this.session.answer(winner)) return;
    this.view = this.session.settled() ? "results" : "pairs";
    this.render();
  }

  undo(): void {
    if (this.session.undo()) this.render();
  }
}
