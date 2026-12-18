// Local-storage persistence for the lists (docs/architecture.md "Data", ADR 0002).
// One JSON document under one key. Saved after every change; loaded through migrate() so a later version can
// read what this one wrote. Nothing here touches the network.
import type { Answer, Doc, Env, Limits, ListData, ListItem } from "./types.ts";

export const STORAGE_KEY = "mattersmore:v1";
export const UNREADABLE_KEY = "mattersmore:v1:unreadable";

/** The two methods of Storage that the app uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class MigrateError extends Error {
  readonly reason: "invalid" | "newer";
  constructor(reason: "invalid" | "newer") {
    super(reason === "newer" ? "These lists were saved by a newer version of the app." : "That isn't a Matters More list file.");
    this.name = "MigrateError";
    this.reason = reason;
  }
}

export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}

export type LoadStatus = "empty" | "ok" | "unreadable" | "unavailable";

/** Reaching `window.localStorage` can itself throw (blocked site data). Null means "no storage". */
export function safeStorage(get: () => StorageLike | null | undefined): StorageLike | null {
  try {
    return get() ?? null;
  } catch {
    return null;
  }
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max).join("") : text;
}

function cleanItems(raw: unknown, limits: Limits): ListItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: ListItem[] = [];
  for (const r of raw) {
    if (items.length >= limits.maxItems) break;
    if (!isRecord(r) || typeof r.id !== "string" || typeof r.text !== "string" || seen.has(r.id)) continue;
    const text = clip(r.text.trim(), limits.maxTextLength);
    if (!text || !r.id) continue;
    seen.add(r.id);
    items.push({ id: r.id, text });
  }
  return items;
}

function cleanAnswers(raw: unknown, ids: ReadonlySet<string>): Answer[] {
  if (!Array.isArray(raw)) return [];
  const out: Answer[] = [];
  for (const r of raw) {
    if (!isRecord(r) || typeof r.a !== "string" || typeof r.b !== "string") continue;
    const { a, b, winner } = r;
    if (a === b || !ids.has(a) || !ids.has(b)) continue;
    if (winner !== null && winner !== a && winner !== b) continue;
    out.push({ a, b, winner });
  }
  return out;
}

function cleanList(raw: unknown, limits: Limits, env: Env): ListData | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const items = cleanItems(raw.items, limits);
  const stamp = (v: unknown): string => (typeof v === "string" && v ? v : env.now());
  return {
    id: raw.id,
    name: clip(typeof raw.name === "string" ? raw.name.trim() : "", limits.maxListNameLength),
    createdAt: stamp(raw.createdAt),
    updatedAt: stamp(raw.updatedAt),
    items,
    comparisons: cleanAnswers(raw.comparisons, new Set(items.map((i) => i.id))),
  };
}

/**
 * Turn whatever was stored (or a backup file) into a current Doc. Bad entries are dropped rather than
 * failing the whole document. Add a case per version here; v2 reads v1 data through this.
 */
export function migrate(raw: unknown, limits: Limits, env: Env): Doc {
  if (!isRecord(raw) || typeof raw.version !== "number") throw new MigrateError("invalid");
  if (raw.version > 1) throw new MigrateError("newer");
  if (raw.version !== 1 || !Array.isArray(raw.lists)) throw new MigrateError("invalid");
  const lists: ListData[] = [];
  const seen = new Set<string>();
  for (const r of raw.lists) {
    const list = cleanList(r, limits, env);
    if (!list || seen.has(list.id) || lists.length >= limits.maxLists) continue;
    seen.add(list.id);
    lists.push(list);
  }
  return { version: 1, lists };
}

export class Store {
  doc: Doc = { version: 1, lists: [] };
  /** False while the browser refuses to save (private mode, quota, disabled). Drives the banner. */
  saving = true;
  readonly #storage: StorageLike | null;
  readonly #limits: Limits;
  readonly #env: Env;

  constructor(storage: StorageLike | null, limits: Limits, env: Env) {
    this.#storage = storage;
    this.#limits = limits;
    this.#env = env;
  }

  load(): LoadStatus {
    if (!this.#storage) {
      this.saving = false;
      return "unavailable";
    }
    let text: string | null;
    try {
      text = this.#storage.getItem(STORAGE_KEY);
    } catch {
      this.saving = false;
      return "unavailable";
    }
    if (text === null) return "empty";
    try {
      this.doc = migrate(JSON.parse(text), this.#limits, this.#env);
      return "ok";
    } catch {
      // Keep the unreadable text where it is findable, instead of overwriting it with a fresh start.
      try {
        this.#storage.setItem(UNREADABLE_KEY, text);
      } catch {
        this.saving = false;
      }
      return "unreadable";
    }
  }

  /** Write the document. Returns false (and sets `saving`) when the browser refuses. */
  save(): boolean {
    try {
      if (!this.#storage) throw new Error("no storage");
      this.#storage.setItem(STORAGE_KEY, JSON.stringify(this.doc));
      this.saving = true;
    } catch {
      this.saving = false;
    }
    return this.saving;
  }

  get(id: string): ListData | undefined {
    return this.doc.lists.find((l) => l.id === id);
  }

  createList(name: string): ListData {
    if (this.doc.lists.length >= this.#limits.maxLists) {
      throw new LimitError(`You can keep up to ${this.#limits.maxLists} lists. Delete one to make room.`);
    }
    const now = this.#env.now();
    const list: ListData = {
      id: this.#env.newId(),
      name: clip(name.trim(), this.#limits.maxListNameLength),
      createdAt: now,
      updatedAt: now,
      items: [],
      comparisons: [],
    };
    this.doc.lists.push(list);
    // Not saved here: a list nobody has typed into stays out of local storage until the first change.
    return list;
  }

  rename(id: string, name: string): void {
    const list = this.get(id);
    if (!list) return;
    list.name = clip(name.trim(), this.#limits.maxListNameLength);
    list.updatedAt = this.#env.now();
    this.save();
  }

  /** Called by the session after it changes a list. */
  touch(): void {
    this.save();
  }

  remove(id: string): void {
    this.doc.lists = this.doc.lists.filter((l) => l.id !== id);
    this.save();
  }

  removeAll(): void {
    this.doc.lists = [];
    this.save();
  }

  /** The whole document as a JSON backup file. */
  exportBackup(): string {
    return JSON.stringify(this.doc, null, 2);
  }

  /**
   * Read a backup file. Lists with an id already here replace that list; the rest are added. All or nothing:
   * if the result would pass the list cap, nothing changes.
   */
  importBackup(text: string): { added: number; replaced: number } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new MigrateError("invalid");
    }
    const incoming = migrate(parsed, this.#limits, this.#env).lists;
    const existing = new Set(this.doc.lists.map((l) => l.id));
    const added = incoming.filter((l) => !existing.has(l.id)).length;
    if (this.doc.lists.length + added > this.#limits.maxLists) {
      throw new LimitError(`That file would take you past ${this.#limits.maxLists} lists. Delete some lists first.`);
    }
    const byId = new Map(incoming.map((l) => [l.id, l]));
    const merged = this.doc.lists.map((l) => byId.get(l.id) ?? l);
    for (const l of incoming) if (!existing.has(l.id)) merged.push(l);
    this.doc.lists = merged;
    this.save();
    return { added, replaced: incoming.length - added };
  }
}
