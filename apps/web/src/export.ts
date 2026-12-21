// Plain-text outputs of a ranking: the copy text, the .txt and the .csv. Built in the browser, never uploaded.
import type { RankedRow } from "./session.ts";

/** Numbered plain text, one line per item. */
export function toText(name: string, rows: readonly RankedRow[]): string {
  const head = name ? `${name}\n\n` : "";
  return `${head}${rows.map((r) => `${r.place}. ${r.text}`).join("\n")}\n`;
}

/** A CSV cell. Quoted when needed, and a leading = + - @ is defused so a spreadsheet won't run it. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: readonly RankedRow[]): string {
  const lines = rows.map((r) => [String(r.place), csvCell(r.text), String(r.score)].join(","));
  return `rank,item,score\r\n${lines.join("\r\n")}\r\n`;
}

/** A safe file name stem from a list name. */
export function fileStem(name: string, fallback: string): string {
  const stem = name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, 60);
  return stem || fallback;
}
