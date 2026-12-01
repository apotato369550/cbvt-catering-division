import type { Period } from "./period";

const DAY_MS = 86_400_000;
// Manila uses UTC+08:00 year-round. Shift before using UTC calendar methods
// so the reporting range does not depend on the server's local timezone.
const MANILA_OFFSET_MS = 8 * 3_600_000;

export function reportingRange(period: Period, now = new Date()) {
  const local = new Date(now.getTime() + MANILA_OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const date = local.getUTCDate();
  const midnight = Date.UTC(year, month, date);
  const monday = midnight - ((local.getUTCDay() + 6) % 7) * DAY_MS;
  const start =
    period === "this-month"
      ? Date.UTC(year, month, 1)
      : period === "last-week"
        ? monday - 7 * DAY_MS
        : monday;
  const end =
    period === "this-month"
      ? Date.UTC(year, month + 1, 1)
      : period === "last-week"
        ? monday
        : monday + 7 * DAY_MS;
  return {
    start: new Date(start - MANILA_OFFSET_MS),
    end: new Date(end - MANILA_OFFSET_MS),
  };
}

export function chartRanges(
  period: Period,
  range: ReturnType<typeof reportingRange>,
) {
  const monthly = period === "this-month";
  const step = (monthly ? 7 : 1) * DAY_MS;
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    ...(monthly ? { month: "short", day: "numeric" } : { weekday: "short" }),
  });
  const ranges = [];
  for (let cursor = +range.start; cursor < +range.end; cursor += step) {
    const start = new Date(cursor);
    ranges.push({
      start,
      end: new Date(Math.min(cursor + step, +range.end)),
      label: format.format(start),
    });
  }
  return ranges;
}
