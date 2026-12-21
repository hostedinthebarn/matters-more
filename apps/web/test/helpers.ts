import type { StorageLike } from "../src/store.ts";
import type { Env, Limits } from "../src/types.ts";

export const LIMITS: Limits = { maxLists: 3, maxItems: 5, maxTextLength: 10, maxListNameLength: 8 };

export function fakeEnv(prefix = "id"): Env {
  let n = 0;
  let t = 0;
  return {
    newId: () => `${prefix}${++n}`,
    now: () => new Date(Date.UTC(2026, 11, 22, 0, 0, ++t)).toISOString(),
  };
}

export class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  failWrites = false;
  failReads = false;
  getItem(key: string): string | null {
    if (this.failReads) throw new Error("denied");
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("quota");
    this.data.set(key, value);
  }
}
