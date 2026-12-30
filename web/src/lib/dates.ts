import { differenceInCalendarDays, format, formatDistanceStrict, isValid, parse as parseWith, parseISO } from 'date-fns';

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

/** The current Manila time (UTC+8, no daylight saving), whatever the device's timezone is */
export function manilaNow(): Date {
  return parseISO(new Date(Date.now() + MANILA_OFFSET_MS).toISOString().slice(0, -1));
}

/** Backend dates are Manila time without a timezone; compare them with manilaNow(), not new Date() */
function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
}

/** Always DD MMM YYYY, e.g. "05 Nov 2026". */
export function formatDate(value: string | null | undefined, fallback = '—'): string {
  const date = parse(value);
  return date ? format(date, 'dd MMM yyyy') : fallback;
}

/** Day and month only, for compact badges: "28 Oct". */
export function formatShortDate(value: string | null | undefined, fallback = '—'): string {
  const date = parse(value);
  return date ? format(date, 'dd MMM') : fallback;
}

/** Relative time, only for notifications and activity: "2 days ago". */
export function formatRelative(value: string | null | undefined, fallback = '—'): string {
  const date = parse(value);
  return date ? `${formatDistanceStrict(date, manilaNow())} ago` : fallback;
}

/** A Date as the backend's LocalDate format ("2026-11-05"), for request bodies. */
export function toIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a typed date ("05 Nov 2026", "05/11/2026", …) to YYYY-MM-DD, or null */
export function parseDisplayDate(text: string): string | null {
  const t = text.trim().replace(/\s+/g, ' ');
  for (const pattern of ['dd MMM yyyy', 'd MMM yyyy', 'dd MMMM yyyy', 'd MMMM yyyy', 'dd/MM/yyyy', 'd/M/yyyy', 'yyyy-MM-dd', 'dd-MM-yyyy']) {
    const date = parseWith(t, pattern, new Date());
    if (isValid(date) && date.getFullYear() >= 1900 && date.getFullYear() <= 2100) return toIsoDate(date);
  }
  return null;
}

/** Whole days from one "YYYY-MM-DD" to another ("16 days"), or null if either is missing */
export function daysBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const a = parseWith(from ?? '', 'yyyy-MM-dd', new Date());
  const b = parseWith(to ?? '', 'yyyy-MM-dd', new Date());
  return isValid(a) && isValid(b) ? differenceInCalendarDays(b, a) : null;
}
