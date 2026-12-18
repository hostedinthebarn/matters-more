import { describe, expect, it, vi } from "vitest";
import { Session, countItems } from "../src/session.ts";
import type { ListData } from "../src/types.ts";
import { LIMITS, fakeEnv } from "./helpers.ts";

function make(text = "", limits = LIMITS) {
  const list: ListData = { id: "l", name: "t", createdAt: "c", updatedAt: "u", items: [], comparisons: [] };
  const onChange = vi.fn();
  const s = new Session(list, limits, fakeEnv(), onChange);
  if (text) s.setItemsFromText(text);
  onChange.mockClear();
  return { s, list, onChange };
}
const roomy = { ...LIMITS, maxItems: 100, maxTextLength: 200 };

describe("items", () => {
  it("builds items from lines, in order, and saves", () => {
    const { s, onChange } = make();
    const r = s.setItemsFromText("Run\r\n\n  Read  \nSleep");
    expect(r).toEqual({ count: 3, duplicates: 0, overCap: 0, truncated: 0 });
    expect(s.list.items.map((i) => i.text)).toEqual(["Run", "Read", "Sleep"]);
    expect(s.itemsText()).toBe("Run\nRead\nSleep");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(s.list.updatedAt).toMatch(/^2026-/);
  });
  it("drops repeats (ignoring case), cuts long lines and stops at the cap", () => {
    const { s } = make();
    const r = s.setItemsFromText("Run\nrun\nA very long line indeed\n2\n3\n4\n5\n6\n7");
    expect(r).toEqual({ count: 5, duplicates: 1, overCap: 3, truncated: 1 });
    expect(s.list.items.map((i) => i.text)).toEqual(["Run", "A very lon", "2", "3", "4"]);
  });
  it("cuts by characters, not UTF-16 units", () => {
    const { s } = make();
    s.setItemsFromText("😀".repeat(12));
    expect(Array.from(s.list.items[0]!.text)).toHaveLength(10);
  });
  it("keeps answers when an item is added, and drops only a removed item's answers", () => {
    const { s } = make("a\nb\nc", roomy);
    const [a, b, c] = s.list.items.map((i) => i.id);
    s.list.comparisons = [{ a: a!, b: b!, winner: a! }, { a: b!, b: c!, winner: null }];
    s.setItemsFromText("a\nb\nc\nd");
    expect(s.list.comparisons).toHaveLength(2);
    expect(s.list.items.map((i) => i.id).slice(0, 3)).toEqual([a, b, c]);
    s.setItemsFromText("a\nb\nd");
    expect(s.list.comparisons).toEqual([{ a, b, winner: a }]);
  });
  it("gives repeated texts across edits their own ids", () => {
    const { s } = make("a\nb", roomy);
    const ids = s.list.items.map((i) => i.id);
    s.setItemsFromText("b\na");
    expect(s.list.items.map((i) => i.id)).toEqual([ids[1], ids[0]]);
  });
});

describe("countItems", () => {
  it("counts what setItemsFromText would keep", () => {
    expect(countItems("a\n\n A \nb\nc\nd\ne\nf\ng", LIMITS)).toBe(LIMITS.maxItems);
    expect(countItems("", LIMITS)).toBe(0);
  });
});

describe("pairs, answers and undo", () => {
  it("has no pair for fewer than two items, and is not 'settled'", () => {
    const { s } = make("only one");
    expect(s.pair()).toBeNull();
    expect(s.settled()).toBe(false);
    expect(s.answer(null)).toBe(false);
    expect(s.canUndo()).toBe(false);
    expect(s.undo()).toBe(false);
  });
  it("asks, records, and settles a list of three", () => {
    const { s, onChange } = make("a\nb\nc");
    let asked = 0;
    while (s.pair()) {
      const [x, y] = s.pair()!;
      s.answer(x.text < y.text ? x.id : y.id);
      asked++;
    }
    expect(asked).toBeLessThanOrEqual(3);
    expect(s.settled()).toBe(true);
    expect(s.ranking().map((r) => r.text)).toEqual(["a", "b", "c"]);
    expect(s.remaining()).toBe(0);
    expect(onChange).toHaveBeenCalledTimes(asked);
  });
  it("refuses a winner that isn't in the pair", () => {
    const { s } = make("a\nb");
    expect(s.answer("nope")).toBe(false);
    expect(s.list.comparisons).toEqual([]);
  });
  it("takes a tie as an answer", () => {
    const { s } = make("a\nb");
    expect(s.answer(null)).toBe(true);
    expect(s.list.comparisons[0]!.winner).toBeNull();
    expect(s.pair()).toBeNull();
    expect(s.answered()).toBe(1);
  });
  it("undoes the last answer and asks that pair again", () => {
    const { s } = make("a\nb\nc\nd", roomy);
    const first = s.pair()!;
    s.answer(first[0].id);
    const second = s.pair()!;
    s.answer(second[1].id);
    expect(s.canUndo()).toBe(true);
    expect(s.undo()).toBe(true);
    expect(s.list.comparisons).toHaveLength(1);
    expect(s.pair()!.map((i) => i.id)).toEqual(second.map((i) => i.id));
    s.answer(second[0].id);
    expect(s.list.comparisons).toHaveLength(2);
  });
  it("forgets a pending pair whose item was removed", () => {
    const { s } = make("a\nb\nc", roomy);
    const p = s.pair()!;
    s.answer(p[0].id);
    s.undo();
    s.setItemsFromText("a\nb\nc");
    s.undo();
    const q = s.pair()!;
    s.setItemsFromText(s.list.items.filter((i) => i.id !== q[0].id).map((i) => i.text).join("\n"));
    expect(s.pair()!.map((i) => i.id)).not.toContain(q[0].id);
  });
  it("drops a stale pending pair when the item is gone, without an edit in between", () => {
    const { s } = make("a\nb\nc", roomy);
    const p = s.pair()!;
    s.answer(p[0].id);
    s.undo();
    s.list.items = s.list.items.filter((i) => i.id !== p[0].id);
    expect(s.pair()!.map((i) => i.id)).not.toContain(p[0].id);
  });
});

describe("remaining", () => {
  it("counts open pairs, shrinking as answers chain", () => {
    const { s } = make("a\nb\nc\nd", roomy);
    const [a, b, c, d] = s.list.items.map((i) => i.id) as [string, string, string, string];
    expect(s.remaining()).toBe(6);
    s.list.comparisons = [{ a, b, winner: a }];
    expect(s.remaining()).toBe(5);
    s.list.comparisons.push({ a: b, b: c, winner: b });
    expect(s.remaining()).toBe(3);
    s.list.comparisons.push({ a: c, b: d, winner: null });
    expect(s.remaining()).toBe(2);
  });
  it("agrees with the engine about settled, whatever the answers (cycles and ties included)", () => {
    let seed = 7;
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let round = 0; round < 60; round++) {
      const { s } = make("a\nb\nc\nd\ne", roomy);
      const ids = s.list.items.map((i) => i.id);
      for (let k = 0; k < rnd(9); k++) {
        const a = ids[rnd(5)]!;
        const b = ids[rnd(5)]!;
        if (a === b) continue;
        s.list.comparisons.push({ a, b, winner: [a, b, null][rnd(3)]! });
      }
      expect(s.remaining() === 0).toBe(s.pair() === null);
    }
  });
  it("copes with a contradiction (a>b, b>c, c>a)", () => {
    const { s } = make("a\nb\nc", roomy);
    const [a, b, c] = s.list.items.map((i) => i.id) as [string, string, string];
    s.list.comparisons = [{ a, b, winner: a }, { a: b, b: c, winner: b }, { a: c, b: a, winner: c }];
    expect(s.remaining()).toBe(0);
    expect(s.pair()).toBeNull();
  });
  it("counts a b-wins answer too", () => {
    const { s } = make("a\nb", roomy);
    const [a, b] = s.list.items.map((i) => i.id) as [string, string];
    s.list.comparisons = [{ a, b, winner: b }];
    expect(s.remaining()).toBe(0);
  });
});

describe("ranking", () => {
  it("lists best first with a score and a place", () => {
    const { s } = make("low\nhigh", roomy);
    const [low, high] = s.list.items.map((i) => i.id) as [string, string];
    s.list.comparisons = [{ a: low, b: high, winner: high }];
    const rows = s.ranking();
    expect(rows.map((r) => [r.place, r.text])).toEqual([[1, "high"], [2, "low"]]);
    expect(rows[0]!.score).toBeGreaterThan(rows[1]!.score);
  });
});
