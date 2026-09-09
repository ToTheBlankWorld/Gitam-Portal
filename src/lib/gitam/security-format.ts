/**
 * Date helpers for the security (gate entry-exit) feature.
 *
 * glearn sends the entry date as "01-Apr-2026" and times as "7:36PM" - neither
 * is directly parseable by `new Date()` in every browser without normalising,
 * so we parse them once here and share the result between the page and rows.
 */

const PAD = (n: number) => String(n).padStart(2, "0");

const MONTH_ABBR = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

/** Parse "01-Apr-2026" to a Date, or null. */
export function parseSecurityDate(dateStr: string): Date | null {
  const match = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})/.exec(dateStr.trim());
  if (!match) return null;

  const day = Number.parseInt(match[1], 10);
  const monthIndex = MONTH_ABBR.indexOf(match[2].toLowerCase());
  const year = Number.parseInt(match[3], 10);

  if (Number.isNaN(day) || Number.isNaN(year) || monthIndex === -1) return null;
  if (day < 1 || day > 31 || year < 1900 || year > 2100) return null;

  const date = new Date(Date.UTC(year, monthIndex, day));
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Month key that sorts lexicographically like a real (year, month) tuple:
 * "2026-04-01". Unparseable rows collapse to "".
 */
export function monthKeyOf(dateStr: string): string {
  const date = parseSecurityDate(dateStr);
  if (!date) return "";
  return `${date.getFullYear()}-${PAD(date.getMonth() + 1)}`;
}

/** "2026-04" -> "Apr 2026" for the month filter pills. */
export function formatMonthLabel(key: string): string {
  const [year, month] = key.split("-");
  const monthNum = month ? Number.parseInt(month, 10) : NaN;
  if (!year || Number.isNaN(monthNum) || monthNum < 1 || monthNum > 12) return key;
  const monthName = new Date(Date.UTC(Number(year), monthNum - 1, 1)).toLocaleDateString(
    "en-US",
    { month: "short" }
  );
  return `${monthName} ${year}`;
}

/** Render a security date for display, e.g. "01 Apr, 2026". */
export function formatSecurityDate(dateStr: string): string {
  const date = parseSecurityDate(dateStr);
  if (!date) return dateStr;
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}