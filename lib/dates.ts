const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const MAX_RANGE_DAYS = 62;

function parseIsoDate(value: string) {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    return null;
  }
  return time;
}

export function validateDateRange(start: string, end: string): string | null {
  const startTime = parseIsoDate(start);
  const endTime = parseIsoDate(end);
  if (startTime === null || endTime === null) {
    return "Enter a valid start and end date";
  }
  if (endTime < startTime) {
    return "The end date must be on or after the start date";
  }
  if ((endTime - startTime) / DAY_MS + 1 > MAX_RANGE_DAYS) {
    return `The date range can be at most ${MAX_RANGE_DAYS} days`;
  }
  return null;
}

export function buildEventDates(start: string, end: string, includeWeekends: boolean) {
  if (validateDateRange(start, end) !== null) {
    return [];
  }
  const startTime = parseIsoDate(start) as number;
  const endTime = parseIsoDate(end) as number;
  const dates: string[] = [];
  for (let time = startTime; time <= endTime; time += DAY_MS) {
    const day = new Date(time).getUTCDay();
    if (includeWeekends || (day !== 0 && day !== 6)) {
      dates.push(new Date(time).toISOString().slice(0, 10));
    }
  }
  return dates;
}

export type CalendarCell = { date: string | null; votable: boolean };

export function buildCalendarWeeks(start: string, end: string, votable: Set<string>): CalendarCell[][] {
  const startTime = parseIsoDate(start);
  const endTime = parseIsoDate(end);
  if (startTime === null || endTime === null || endTime < startTime) {
    return [];
  }
  const firstTime = startTime - new Date(startTime).getUTCDay() * DAY_MS;
  const lastTime = endTime + (6 - new Date(endTime).getUTCDay()) * DAY_MS;
  const weeks: CalendarCell[][] = [];
  let week: CalendarCell[] = [];
  for (let time = firstTime; time <= lastTime; time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10);
    const inRange = time >= startTime && time <= endTime;
    week.push({ date: inRange ? date : null, votable: inRange && votable.has(date) });
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  return weeks;
}

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const MAX_TIME_SLOTS = 12;

export function timeKey(date: string, time: string) {
  return `${date}T${time}`;
}

export function leadingTimes(times: { date: string; time: string; count: number }[], date: string) {
  const rows = times.filter((item) => item.date === date);
  const max = Math.max(0, ...rows.map((item) => item.count));
  return max > 0 ? rows.filter((item) => item.count === max).map((item) => item.time).sort() : [];
}

export function formatVoteDate(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return {
    weekday: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    month: date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    day: String(date.getUTCDate()),
    label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
    full: date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toDateTimeLocal(value: Date | string) {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toDateInput(value: Date) {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export type EventStatus = "upcoming" | "open" | "closed";

export function getEventStatus(votingStartsAt: Date | string, votingEndsAt: Date | string, now = new Date()): EventStatus {
  const start = new Date(votingStartsAt).getTime();
  const end = new Date(votingEndsAt).getTime();
  const current = now.getTime();
  if (current < start) {
    return "upcoming";
  }
  if (current >= end) {
    return "closed";
  }
  return "open";
}
