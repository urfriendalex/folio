/** Calendar maths for the call booking flow. Day keys are `YYYY-MM-DD`, month keys `YYYY-MM`. */

export type CalSlotMap = Record<string, Array<{ start: string; end?: string }>>;

export type OpenTime = {
  /** Epoch milliseconds: the same moment whatever zone it is shown in. */
  start: number;
  hour: number;
  minute: number;
};

export type Availability = {
  days: Record<string, OpenTime[]>;
  /** Days with at least one open time, in order. */
  openDays: string[];
  /** Earliest and latest hour that is open on any day: the span of the strip under each date. */
  firstHour: number;
  lastHour: number;
  /** Minutes past the hour that calls start on, e.g. `[0, 30]`. */
  minutes: number[];
  /** How many different hours the fullest day has. */
  maxHoursPerDay: number;
};

export type HourBucket = { from: number; hours: number };

const DAY_MS = 86_400_000;
/** A longer strip folds two hours into one square, so it still fits under a date on a phone. */
const MAX_HOUR_SQUARES = 12;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Building an `Intl.DateTimeFormat` is the slow part, and a month of times needs hundreds of reads. */
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let cached = formatters.get(key);
  if (!cached) {
    cached = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, cached);
  }
  return cached;
}

/** Noon UTC, always formatted in UTC: the date can't slip to a neighbour in far-off zones. */
function dateFromKey(dayKey: string) {
  return new Date(`${dayKey}T12:00:00Z`);
}

export function readClock(time: number, timeZone: string) {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of formatter("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(time)) {
    parts[part.type] = part.value;
  }

  return {
    dayKey: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function addDays(dayKey: string, amount: number) {
  return new Date(dateFromKey(dayKey).getTime() + amount * DAY_MS).toISOString().slice(0, 10);
}

export function monthOf(dayKey: string) {
  return dayKey.slice(0, 7);
}

export function shiftMonth(monthKey: string, amount: number) {
  const date = dateFromKey(`${monthKey}-01`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return monthOf(date.toISOString());
}

/** Weeks of a month, padded with `null` around its first and last day. `weekStart`: 1 Monday … 7 Sunday. */
export function buildMonth(monthKey: string, weekStart: number): Array<Array<string | null>> {
  const first = dateFromKey(`${monthKey}-01`);
  const lead = (first.getUTCDay() - weekStart + 7) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, index) => `${monthKey}-${`${index + 1}`.padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

export function getWeekdays(weekStart: number) {
  // 4 January 2027 is a Monday.
  return Array.from({ length: 7 }, (_, index) => {
    const date = dateFromKey(addDays("2027-01-04", weekStart - 1 + index));
    return {
      short: formatter("en-US", { weekday: "short", timeZone: "UTC" }).format(date),
      long: formatter("en-US", { weekday: "long", timeZone: "UTC" }).format(date),
    };
  });
}

/** The first day of the week where the visitor lives; Monday when the browser can't say. */
export function getWeekStart(locale: string): number {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    return (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1;
  } catch {
    return 1;
  }
}

/** Sorts Cal's reply into the visitor's own days and drops times that have already passed. */
export function readAvailability(slots: CalSlotMap, timeZone: string, now: number): Availability {
  const days: Record<string, OpenTime[]> = {};
  const minutes = new Set<number>();
  let firstHour = 24;
  let lastHour = -1;

  for (const { start } of Object.values(slots).flat()) {
    const time = Date.parse(start);
    if (Number.isNaN(time) || time <= now) continue;
    const { dayKey, hour, minute } = readClock(time, timeZone);
    (days[dayKey] ??= []).push({ start: time, hour, minute });
    minutes.add(minute);
    firstHour = Math.min(firstHour, hour);
    lastHour = Math.max(lastHour, hour);
  }

  for (const times of Object.values(days)) times.sort((a, b) => a.start - b.start);

  return {
    days,
    openDays: Object.keys(days).sort(),
    firstHour: lastHour < 0 ? 9 : firstHour,
    lastHour: lastHour < 0 ? 16 : lastHour,
    minutes: [...minutes].sort((a, b) => a - b),
    maxHoursPerDay: Math.max(0, ...Object.values(days).map((times) => new Set(times.map(({ hour }) => hour)).size)),
  };
}

export function getHourBuckets({ firstHour, lastHour }: Pick<Availability, "firstHour" | "lastHour">): HourBucket[] {
  const hours = lastHour - firstHour + 1 > MAX_HOUR_SQUARES ? 2 : 1;
  const from = firstHour - (firstHour % hours);
  return Array.from({ length: Math.ceil((lastHour - from + 1) / hours) }, (_, index) => ({
    from: from + index * hours,
    hours,
  }));
}

export function getBucketFill(times: OpenTime[], bucket: HourBucket, lengthInMinutes: number): "none" | "some" | "all" {
  const open = times.filter(({ hour }) => hour >= bucket.from && hour < bucket.from + bucket.hours).length;
  if (!open) return "none";
  return open >= (60 / lengthInMinutes) * bucket.hours ? "all" : "some";
}

/** `January 2027` */
export function formatMonth(monthKey: string) {
  return formatter("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(dateFromKey(`${monthKey}-01`));
}

/** `Mon, Jan 4`, or `Monday, January 4` for screen readers. */
export function formatDay(dayKey: string, style: "short" | "long" = "short") {
  return formatter("en-US", { weekday: style, month: style, day: "numeric", timeZone: "UTC" }).format(dateFromKey(dayKey));
}

/** `10:00` or `10:00 AM`, following the visitor's own clock. */
export function formatTime(time: number, timeZone: string, hour12: boolean) {
  return formatter(hour12 ? "en-US" : "en-GB", {
    hour: hour12 ? "numeric" : "2-digit",
    minute: "2-digit",
    hour12,
    timeZone,
  }).format(time);
}

/** `10:00 – 10:30`, `11:45 AM – 12:15 PM`; AM or PM is said once when both ends share it. */
export function formatTimeRange(start: number, lengthInMinutes: number, timeZone: string, hour12: boolean) {
  const from = formatTime(start, timeZone, hour12);
  const to = formatTime(start + lengthInMinutes * 60_000, timeZone, hour12);
  const sharesPeriod = hour12 && from.slice(-2) === to.slice(-2);
  return `${sharesPeriod ? from.slice(0, -3) : from} – ${to}`;
}

export function usesHour12(locale?: string) {
  return new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hour12 ?? false;
}

/** `GMT+1` on the given date, so a summer call shows summer time. */
export function formatZoneOffset(timeZone: string, time: number) {
  const parts = formatter("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(time);
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
}
