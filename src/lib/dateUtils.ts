/**
 * Date and timezone utilities centered around Romania time (Europe/Bucharest).
 * Used for daily resets, monthly leaderboard cycles, and calendar calculations.
 */

export const BUCHAREST_TIMEZONE = "Europe/Bucharest";

export interface BucharestDateInfo {
  year: number;
  month: number;
  day: number;
  dateString: string; // "YYYY-MM-DD"
  monthString: string; // "YYYY-MM"
  isFirstDayOfMonth: boolean;
  monthName: string; // e.g. "November 2026"
}

/**
 * Gets the current date/time components in Europe/Bucharest timezone.
 */
export function getBucharestDate(baseDate: Date = new Date()): BucharestDateInfo {
  // Use en-CA to reliably get ISO-like YYYY-MM-DD
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUCHAREST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const dateString = formatter.format(baseDate);
  const [yearStr, monthStr, dayStr] = dateString.split("-");

  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);
  const monthString = `${yearStr}-${monthStr}`;

  const monthNameFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: BUCHAREST_TIMEZONE,
    year: "numeric",
    month: "long",
  });
  const monthName = monthNameFormatter.format(baseDate);

  return {
    year,
    month,
    day,
    dateString,
    monthString,
    isFirstDayOfMonth: day === 1,
    monthName,
  };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Returns today's date string ("YYYY-MM-DD") in Europe/Bucharest timezone.
 */
export function getBucharestTodayString(baseDate: Date = new Date()): string {
  return getBucharestDate(baseDate).dateString;
}

/**
 * Adds (or subtracts) calendar days to a "YYYY-MM-DD" string safely without DST drift.
 */
export function addDaysToDateString(dateString: string, days: number): string {
  const [yearStr, monthStr, dayStr] = dateString.split("-");
  const date = new Date(
    Date.UTC(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1, parseInt(dayStr, 10) + days)
  );
  return date.toISOString().split("T")[0];
}

/**
 * Returns tomorrow's date string ("YYYY-MM-DD") in Europe/Bucharest timezone.
 */
export function getBucharestTomorrowString(baseDate: Date = new Date()): string {
  return addDaysToDateString(getBucharestTodayString(baseDate), 1);
}

/**
 * Returns yesterday's date string ("YYYY-MM-DD") in Europe/Bucharest timezone.
 */
export function getBucharestYesterdayString(baseDate: Date = new Date()): string {
  return addDaysToDateString(getBucharestTodayString(baseDate), -1);
}

const GAME_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Resolves the target game date ("YYYY-MM-DD" in Europe/Bucharest) for daily generators.
 * Supports explicit date, TARGET_DATE env var, or GENERATE_FOR=tomorrow.
 */
export function resolveTargetGameDate(explicitDate?: string): string {
  if (explicitDate && GAME_DATE_REGEX.test(explicitDate)) {
    return explicitDate;
  }
  const envDate = process.env.TARGET_DATE?.trim();
  if (envDate && GAME_DATE_REGEX.test(envDate)) {
    return envDate;
  }
  if (process.env.GENERATE_FOR?.trim().toLowerCase() === "tomorrow") {
    return getBucharestTomorrowString();
  }
  return getBucharestTodayString();
}

/**
 * Checks if the current local time in Bucharest is the 1st of the month.
 */
export function isFirstDayOfBucharestMonth(baseDate?: Date): boolean {
  try {
    const d = baseDate ?? new Date();
    const day = new Intl.DateTimeFormat("en-US", {
      timeZone: BUCHAREST_TIMEZONE,
      day: "numeric",
    }).format(d);
    return day === "1";
  } catch {
    return (baseDate ?? new Date()).getDate() === 1;
  }
}

/**
 * Returns the previous month in "YYYY-MM" format.
 * E.g., "2026-12" -> "2026-11", "2026-01" -> "2025-12"
 */
export function getPreviousMonth(monthString: string): string {
  const [yearStr, monthStr] = monthString.split("-");
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10) - 1;

  if (month < 1) {
    month = 12;
    year -= 1;
  }

  return `${year}-${String(month).padStart(2, "0")}`;
}

/**
 * Formats a "YYYY-MM" string into human-readable English: "November 2026".
 * Deterministic and safe for SSR without relying on Date objects.
 */
export function formatMonthDisplay(monthString: string): string {
  if (!monthString || !monthString.includes("-")) return monthString;
  const [yearStr, monthStr] = monthString.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return monthString;
  }

  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/**
 * Gets the start and end dates (inclusive YYYY-MM-DD) for a given "YYYY-MM".
 */
export function getMonthDateRange(monthString: string): { start: string; end: string } {
  const [yearStr, monthStr] = monthString.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  // Day 0 of next month is the last day of this month
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return {
    start: `${monthString}-01`,
    end: `${monthString}-${String(lastDay).padStart(2, "0")}`,
  };
}
