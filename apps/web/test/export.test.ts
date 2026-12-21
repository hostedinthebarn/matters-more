import { describe, expect, it } from "vitest";
import { csvCell, fileStem, toCsv, toText } from "../src/export.ts";

const rows = [
  { place: 1, id: "a", text: "Run a half marathon", score: 62.5 },
  { place: 2, id: "b", text: 'Read "Dune", again', score: 37.5 },
];

describe("export", () => {
  it("makes numbered plain text, with the list name on top when there is one", () => {
    expect(toText("2027 goals", rows)).toBe('2027 goals\n\n1. Run a half marathon\n2. Read "Dune", again\n');
    expect(toText("", rows)).toBe('1. Run a half marathon\n2. Read "Dune", again\n');
  });
  it("makes CSV with quoting", () => {
    expect(toCsv(rows)).toBe('rank,item,score\r\n1,Run a half marathon,62.5\r\n2,"Read ""Dune"", again",37.5\r\n');
  });
  it("defuses spreadsheet formulas", () => {
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)"]) expect(csvCell(bad)).toBe(`'${bad}`);
    expect(csvCell("fine")).toBe("fine");
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
  });
  it("makes a safe file name", () => {
    expect(fileStem("2027 Goals: the big ones!", "x")).toBe("2027-goals-the-big-ones");
    expect(fileStem("../../etc/passwd", "x")).toBe("etcpasswd");
    expect(fileStem("???", "matters-more")).toBe("matters-more");
    expect(fileStem("a".repeat(100), "x")).toHaveLength(60);
  });
});
