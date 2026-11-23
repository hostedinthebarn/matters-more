import { describe, expect, it } from "vitest";
import * as core from "../src/index.ts";

describe("ranking-core scaffold", () => {
  it("loads", () => {
    expect(core).toBeTypeOf("object");
  });
});
