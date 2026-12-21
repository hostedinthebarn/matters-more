// The launch-date gate (Gary, 2026-11-20: never hold a PR open for a date). Before the launch day, in the
// site's own time zone, the build marks every page noindex and robots.txt disallows all. The date and zone
// come from config.json, never from code.

/** Today's calendar date (YYYY-MM-DD) in the given IANA time zone. */
export function todayIn(timeZone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** True from the start of the launch day, in the site's time zone. ISO dates compare as strings. */
export function isLaunched(launch: { date: string; timeZone: string }, now: Date): boolean {
  return todayIn(launch.timeZone, now) >= launch.date;
}
