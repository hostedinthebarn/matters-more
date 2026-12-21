// One list's working state: its items, its answers, the next pair, undo and the ranking.
// Pure logic over a ListData; the caller saves it through `onChange`. The maths is packages/ranking-core's.
import { comparison, dedupe, nextPair, rank } from "@which-first/ranking-core";
import type { Comparison } from "@which-first/ranking-core";
import type { Env, Limits, ListData } from "./types.ts";

export interface ItemsResult {
  count: number;
  /** Lines that repeated an earlier line (ignoring case) and were left out. */
  duplicates: number;
  /** Lines left out because the list is full. */
  overCap: number;
  /** Lines cut to the length limit. */
  truncated: number;
}

export interface RankedRow {
  place: number;
  id: string;
  text: string;
  score: number;
}

function parseLines(text: string, limits: Limits): { lines: string[]; duplicates: number; overCap: number; truncated: number } {
  const seen = new Set<string>();
  const lines: string[] = [];
  let duplicates = 0;
  let overCap = 0;
  let truncated = 0;
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    const chars = Array.from(line);
    if (chars.length > limits.maxTextLength) {
      line = chars.slice(0, limits.maxTextLength).join("");
      truncated++;
    }
    const key = line.toLowerCase();
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    if (lines.length >= limits.maxItems) {
      overCap++;
      continue;
    }
    lines.push(line);
  }
  return { lines, duplicates, overCap, truncated };
}

/** How many items this text would make (blank lines, repeats and lines past the cap don't count). */
export function countItems(text: string, limits: Limits): number {
  return parseLines(text, limits).lines.length;
}

export class Session {
  readonly list: ListData;
  readonly #limits: Limits;
  readonly #env: Env;
  readonly #onChange: () => void;
  /** After an undo, the pair that was just taken back is asked again first. In memory only. */
  #pending: [string, string] | null = null;

  constructor(list: ListData, limits: Limits, env: Env, onChange: () => void) {
    this.list = list;
    this.#limits = limits;
    this.#env = env;
    this.#onChange = onChange;
  }

  #changed(): void {
    this.list.updatedAt = this.#env.now();
    this.#onChange();
  }

  /** The text for the editor box: one item per line. */
  itemsText(): string {
    return this.list.items.map((i) => i.text).join("\n");
  }

  /**
   * Set the items from one-per-line text. A line that matches an existing item (same text) keeps that
   * item and its answers; a new line is a new item; a removed line drops only its own answers.
   */
  setItemsFromText(text: string): ItemsResult {
    const { lines, duplicates, overCap, truncated } = parseLines(text, this.#limits);
    const free = new Map<string, string[]>();
    for (const item of this.list.items) free.set(item.text, [...(free.get(item.text) ?? []), item.id]);
    const items = lines.map((line) => ({ id: free.get(line)?.shift() ?? this.#env.newId(), text: line }));
    const ids = new Set(items.map((i) => i.id));
    this.list.items = items;
    this.list.comparisons = this.list.comparisons.filter((c) => ids.has(c.a) && ids.has(c.b));
    this.#pending = null;
    this.#changed();
    return { count: items.length, duplicates, overCap, truncated };
  }

  #engineAnswers(): Comparison<string>[] {
    return this.list.comparisons.map((c) => comparison(c.a, c.b, c.winner));
  }

  /** The pair to ask next, or null when the order is settled (or there are fewer than two items). */
  pair(): [{ id: string; text: string }, { id: string; text: string }] | null {
    const byId = new Map(this.list.items.map((i) => [i.id, i]));
    const pending = this.#pending;
    const ids = pending && byId.has(pending[0]) && byId.has(pending[1]) ? pending : nextPair(this.list.items.map((i) => i.id), this.#engineAnswers());
    if (!ids) return null;
    return [byId.get(ids[0])!, byId.get(ids[1])!];
  }

  settled(): boolean {
    return this.list.items.length >= 2 && this.pair() === null;
  }

  /** Record the answer for the current pair: the winner's id, or null for "about the same". */
  answer(winnerId: string | null): boolean {
    const pair = this.pair();
    if (!pair) return false;
    const [a, b] = pair;
    if (winnerId !== null && winnerId !== a.id && winnerId !== b.id) return false;
    this.list.comparisons.push({ a: a.id, b: b.id, winner: winnerId });
    this.#pending = null;
    this.#changed();
    return true;
  }

  canUndo(): boolean {
    return this.list.comparisons.length > 0;
  }

  /** Take back the last answer and ask that pair again. */
  undo(): boolean {
    const last = this.list.comparisons.pop();
    if (!last) return false;
    this.#pending = [last.a, last.b];
    this.#changed();
    return true;
  }

  answered(): number {
    return dedupe(this.#engineAnswers()).length;
  }

  /** How many pairs are still open: not asked, and not implied by chaining the answers. */
  remaining(): number {
    const ids = this.list.items.map((i) => i.id);
    const beats = new Map<string, Set<string>>(ids.map((id) => [id, new Set<string>()]));
    const asked = new Set<string>();
    for (const c of dedupe(this.#engineAnswers())) {
      asked.add(JSON.stringify([c.a, c.b].sort()));
      if (c.winner !== null) beats.get(c.winner)!.add(c.winner === c.a ? c.b : c.a);
    }
    const below = new Map<string, Set<string>>();
    const reach = (x: string, stack: ReadonlySet<string>): Set<string> => {
      const hit = below.get(x);
      if (hit) return hit;
      const out = new Set<string>();
      const inner = new Set(stack).add(x);
      for (const y of beats.get(x)!) {
        if (stack.has(y)) continue;
        out.add(y);
        for (const z of reach(y, inner)) out.add(z);
      }
      below.set(x, out);
      return out;
    };
    // Same order as the engine's own closure, so a contradiction resolves the same way and 0 means settled.
    for (const id of ids) reach(id, new Set());
    let open = 0;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i]!;
        const b = ids[j]!;
        if (asked.has(JSON.stringify([a, b].sort())) || below.get(a)!.has(b) || below.get(b)!.has(a)) continue;
        open++;
      }
    }
    return open;
  }

  /** Best first, with the 0-100 display score. */
  ranking(): RankedRow[] {
    const items = this.list.items;
    const ranked = rank(items.map((i) => i.id), this.#engineAnswers());
    const byId = new Map(items.map((i) => [i.id, i]));
    return ranked.order.map((id, n) => ({ place: n + 1, id, text: byId.get(id)!.text, score: ranked.scores.get(id)! }));
  }
}
