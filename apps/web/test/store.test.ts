import { describe, expect, it } from "vitest";
import { LimitError, MigrateError, STORAGE_KEY, Store, UNREADABLE_KEY, migrate, safeStorage } from "../src/store.ts";
import { LIMITS, MemoryStorage, fakeEnv } from "./helpers.ts";

const make = (storage: MemoryStorage | null = new MemoryStorage(), prefix = "id") => new Store(storage, LIMITS, fakeEnv(prefix));

describe("safeStorage", () => {
  it("returns the storage, or null when absent or when reaching it throws", () => {
    const m = new MemoryStorage();
    expect(safeStorage(() => m)).toBe(m);
    expect(safeStorage(() => undefined)).toBeNull();
    expect(safeStorage(() => { throw new Error("SecurityError"); })).toBeNull();
  });
});

describe("migrate", () => {
  const env = fakeEnv();
  it("rejects what isn't a v1 document", () => {
    for (const bad of [null, [], "x", {}, { version: "1", lists: [] }, { version: 0, lists: [] }, { version: 1 }, { version: 1, lists: {} }]) {
      expect(() => migrate(bad, LIMITS, env)).toThrow(MigrateError);
    }
  });
  it("says so when the file is from a newer version", () => {
    expect(() => migrate({ version: 2, lists: [] }, LIMITS, env)).toThrow(/newer version/);
    try { migrate({ version: 2 }, LIMITS, env); } catch (e) { expect((e as MigrateError).reason).toBe("newer"); }
  });
  it("keeps a good list as it is", () => {
    const list = { id: "l", name: "Goals", createdAt: "c", updatedAt: "u", items: [{ id: "a", text: "Run" }, { id: "b", text: "Read" }], comparisons: [{ a: "a", b: "b", winner: "a" }] };
    expect(migrate({ version: 1, lists: [list] }, LIMITS, env)).toEqual({ version: 1, lists: [list] });
  });
  it("drops bad entries instead of failing, and applies the caps", () => {
    const doc = migrate(
      {
        version: 1,
        lists: [
          "nope",
          { id: "" },
          { name: "no id" },
          { id: "l1", name: 5, items: "x", comparisons: "y" },
          { id: "l1", name: "dup id" },
          {
            id: "l2",
            name: "  a very long list name  ",
            createdAt: "",
            updatedAt: 3,
            items: [
              null,
              { id: 1, text: "x" },
              { id: "a", text: 4 },
              { id: "", text: "no id" },
              { id: "a", text: "  first item is too long  " },
              { id: "a", text: "repeated id" },
              { id: "b", text: "   " },
              { id: "c", text: "ok" },
              { id: "d", text: "d" },
              { id: "e", text: "e" },
              { id: "f", text: "f" },
              { id: "g", text: "over the cap" },
            ],
            comparisons: [
              null,
              { a: 1, b: "c" },
              { a: "a", b: "a", winner: "a" },
              { a: "a", b: "zzz", winner: "a" },
              { a: "a", b: "c", winner: "d" },
              { a: "a", b: "c", winner: "c" },
              { a: "a", b: "c", winner: null },
            ],
          },
          { id: "l3" },
          { id: "l4" },
        ],
      },
      LIMITS,
      env,
    );
    expect(doc.lists.map((l) => l.id)).toEqual(["l1", "l2", "l3"]);
    expect(doc.lists[0]).toMatchObject({ name: "", items: [], comparisons: [] });
    const l2 = doc.lists[1]!;
    expect(l2.name).toBe("a very l");
    expect(l2.items.map((i) => i.id)).toEqual(["a", "c", "d", "e", "f"]);
    expect(l2.items[0]!.text).toBe("first item");
    expect(l2.comparisons).toEqual([{ a: "a", b: "c", winner: "c" }, { a: "a", b: "c", winner: null }]);
    expect(l2.createdAt).toMatch(/^2026-/);
    expect(l2.updatedAt).toMatch(/^2026-/);
  });
});

describe("Store load and save", () => {
  it("starts empty with nothing stored, and writes nothing until a change", () => {
    const storage = new MemoryStorage();
    const s = make(storage);
    expect(s.load()).toBe("empty");
    s.createList("one");
    expect(storage.data.size).toBe(0);
    expect(s.save()).toBe(true);
    expect(JSON.parse(storage.data.get(STORAGE_KEY)!).lists).toHaveLength(1);
  });
  it("round-trips through storage", () => {
    const storage = new MemoryStorage();
    const a = make(storage);
    a.createList("one");
    a.touch();
    const b = make(storage);
    expect(b.load()).toBe("ok");
    expect(b.doc).toEqual(a.doc);
    expect(b.saving).toBe(true);
  });
  it("reports unavailable storage, and keeps working in memory", () => {
    const s = make(null);
    expect(s.load()).toBe("unavailable");
    expect(s.saving).toBe(false);
    s.createList("x");
    expect(s.save()).toBe(false);
    expect(s.doc.lists).toHaveLength(1);
  });
  it("reports storage that throws on read", () => {
    const storage = new MemoryStorage();
    storage.failReads = true;
    const s = make(storage);
    expect(s.load()).toBe("unavailable");
    expect(s.saving).toBe(false);
  });
  it("shows the refused-save state, and clears it when a save works again", () => {
    const storage = new MemoryStorage();
    const s = make(storage);
    s.load();
    s.createList("x");
    storage.failWrites = true;
    expect(s.save()).toBe(false);
    expect(s.saving).toBe(false);
    storage.failWrites = false;
    expect(s.save()).toBe(true);
    expect(s.saving).toBe(true);
  });
  it("keeps unreadable data under its own key instead of overwriting it", () => {
    for (const bad of ["{not json", JSON.stringify({ version: 9, lists: [] })]) {
      const storage = new MemoryStorage();
      storage.data.set(STORAGE_KEY, bad);
      const s = make(storage);
      expect(s.load()).toBe("unreadable");
      expect(storage.data.get(UNREADABLE_KEY)).toBe(bad);
      expect(s.doc.lists).toEqual([]);
      expect(s.saving).toBe(true);
    }
  });
  it("notes when even the unreadable copy can't be kept", () => {
    const storage = new MemoryStorage();
    storage.data.set(STORAGE_KEY, "{bad");
    storage.failWrites = true;
    const s = make(storage);
    expect(s.load()).toBe("unreadable");
    expect(s.saving).toBe(false);
  });
});

describe("Store lists", () => {
  it("creates, finds, renames, touches and removes lists", () => {
    const s = make();
    const a = s.createList("  Goals  ");
    expect(a.name).toBe("Goals");
    expect(s.get(a.id)).toBe(a);
    s.rename(a.id, "A much longer name");
    expect(a.name).toBe("A much l");
    s.rename("missing", "x");
    const b = s.createList("b");
    s.remove(a.id);
    expect(s.doc.lists).toEqual([b]);
    s.removeAll();
    expect(s.doc.lists).toEqual([]);
  });
  it("refuses a list past the cap", () => {
    const s = make();
    for (let i = 0; i < LIMITS.maxLists; i++) s.createList(String(i));
    expect(() => s.createList("one too many")).toThrow(LimitError);
  });
});

describe("backup and restore", () => {
  const filled = (storage = new MemoryStorage()) => {
    const s = make(storage);
    const l = s.createList("Goals");
    l.items = [{ id: "a", text: "Run" }, { id: "b", text: "Read" }];
    l.comparisons = [{ a: "a", b: "b", winner: "a" }];
    s.touch();
    return s;
  };
  it("restores into another browser exactly what was backed up", () => {
    const from = filled();
    const to = make();
    expect(to.importBackup(from.exportBackup())).toEqual({ added: 1, replaced: 0 });
    expect(to.doc).toEqual(from.doc);
  });
  it("replaces a list with the same id and adds the others", () => {
    const from = filled();
    const text = from.exportBackup();
    const to = make(new MemoryStorage(), "other");
    to.importBackup(text);
    to.doc.lists[0]!.name = "changed";
    to.createList("local");
    expect(to.importBackup(text)).toEqual({ added: 0, replaced: 1 });
    expect(to.doc.lists.map((l) => l.name)).toEqual(["Goals", "local"]);
  });
  it("rejects a file that isn't a backup, and changes nothing", () => {
    const s = filled();
    const before = JSON.stringify(s.doc);
    expect(() => s.importBackup("not json")).toThrow(MigrateError);
    expect(() => s.importBackup('{"version":1}')).toThrow(MigrateError);
    expect(JSON.stringify(s.doc)).toBe(before);
  });
  it("rejects a file that would pass the list cap, and changes nothing", () => {
    const big = make(new MemoryStorage(), "big");
    for (let i = 0; i < LIMITS.maxLists; i++) big.createList(String(i));
    const s = filled();
    const before = JSON.stringify(s.doc);
    expect(() => s.importBackup(big.exportBackup())).toThrow(LimitError);
    expect(JSON.stringify(s.doc)).toBe(before);
  });
});
