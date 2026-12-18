import { Store, safeStorage } from "./store.ts";
import type { Limits } from "./types.ts";
import { App } from "./ui/app.ts";

// Injected by the build from apps/web/config.json.
declare const __LIMITS__: Limits;

const env = { now: () => new Date().toISOString(), newId: () => crypto.randomUUID() };
const store = new Store(safeStorage(() => window.localStorage), __LIMITS__, env);
const status = store.load();
const notice =
  status === "unreadable"
    ? "Your saved lists couldn't be read, so this is a fresh start. The unreadable copy is still kept in this browser."
    : "";

const need = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
};
const app = new App(store, __LIMITS__, env, { main: need("app"), menu: need("menu"), banner: need("banner"), status: need("status") }, notice);
document.addEventListener("keydown", (e) => app.key(e));
app.render();
