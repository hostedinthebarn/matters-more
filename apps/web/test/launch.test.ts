import { describe, expect, it } from "vitest";
import { isLaunched, todayIn } from "../src/launch.ts";

// 2026-12-22 is a Tuesday; in December Texas is on CST, UTC-6. Midnight Texas is 06:00 UTC.
const launch = { date: "2026-12-22", timeZone: "America/Chicago" };
const at = (iso: string) => new Date(iso);

describe("launch gate", () => {
  it("is closed the day before", () => {
    expect(isLaunched(launch, at("2026-12-21T12:00:00Z"))).toBe(false);
  });
  it("is closed at UTC midnight that begins the launch day, because Texas is still on the 21st", () => {
    expect(todayIn(launch.timeZone, at("2026-12-22T00:00:00Z"))).toBe("2026-12-21");
    expect(isLaunched(launch, at("2026-12-22T00:00:00Z"))).toBe(false);
    expect(isLaunched(launch, at("2026-12-22T05:59:59Z"))).toBe(false);
  });
  it("opens at midnight Texas time, which is 06:00 UTC", () => {
    expect(isLaunched(launch, at("2026-12-22T06:00:00Z"))).toBe(true);
  });
  it("stays open the day itself and after, including the UTC-midnight that ends it", () => {
    expect(isLaunched(launch, at("2026-12-22T23:59:59Z"))).toBe(true);
    expect(isLaunched(launch, at("2026-12-23T00:00:00Z"))).toBe(true);
    expect(isLaunched(launch, at("2027-03-01T00:00:00Z"))).toBe(true);
  });
  it("follows the configured zone, not a fixed offset", () => {
    expect(isLaunched({ date: "2026-12-22", timeZone: "Pacific/Auckland" }, at("2026-12-21T12:00:00Z"))).toBe(true);
  });
});
