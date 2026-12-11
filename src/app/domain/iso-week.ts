/**
 * ISO-8601 week helpers. Weeks start on Monday and week 1 is the week that
 * contains January 4th. All arithmetic is done in UTC so time zones and
 * daylight saving changes cannot shift a date by one day. For the same reason,
 * the dates returned here must also be shown in UTC.
 */

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export interface IsoWeek {
  year: number;
  week: number;
}

/** Monday (UTC midnight) of the given ISO week. */
export function isoWeekStart(year: number, week: number): Date {
  const jan4 = Date.UTC(year, 0, 4);
  const jan4Weekday = (new Date(jan4).getUTCDay() + 6) % 7; // 0 = Monday
  return new Date(jan4 - jan4Weekday * DAY_MS + (week - 1) * 7 * DAY_MS);
}

/** ISO week that contains a calendar date (its local year, month and day). */
export function isoWeekOf(date: Date): IsoWeek {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = (new Date(day).getUTCDay() + 6) % 7;
  // A week that falls in two years belongs to the year of its Thursday, its middle day.
  const thursday = new Date(day + (3 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const week =
    Math.floor((thursday.getTime() - isoWeekStart(year, 1).getTime()) / (7 * DAY_MS)) + 1;
  return { year, week };
}

/** 52 or 53: a year has 53 ISO weeks when December 28th falls in week 53. */
export function weeksInYear(year: number): number {
  return isoWeekOf(new Date(year, 11, 28)).week;
}

/** Index 0–6 of a weekday name, or -1 for names that are not weekdays. */
export function weekdayIndex(name: string): number {
  return WEEKDAYS.findIndex((day) => day.toLowerCase() === name.trim().toLowerCase());
}

/**
 * Calendar date of a weekday inside an ISO week, or null for custom day names, which the
 * React version allowed as free text and may still exist in the database.
 */
export function dateOfWeekday(year: number, week: number, dayName: string): Date | null {
  const index = weekdayIndex(dayName);
  if (index < 0) return null;
  return new Date(isoWeekStart(year, week).getTime() + index * DAY_MS);
}

/** Inclusive date range of a week, e.g. for "Mon 23 Nov – Sun 29 Nov". */
export function weekRange(year: number, week: number): { start: Date; end: Date } {
  const start = isoWeekStart(year, week);
  return { start, end: new Date(start.getTime() + 6 * DAY_MS) };
}
