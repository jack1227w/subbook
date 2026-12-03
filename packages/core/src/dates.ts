/** Local-date helpers. Noon avoids DST edges when adding days/months. */

export function isoOf(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISO(iso: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
  return date;
}

export function todayISO(now?: Date | string): string {
  if (typeof now === 'string') {
    const parsed = parseISO(now);
    return parsed ? isoOf(parsed) : isoOf(new Date());
  }
  const date = now ? new Date(now) : new Date();
  return isoOf(Number.isNaN(date.getTime()) ? new Date() : date);
}

export function addDaysISO(iso: string, days: number): string | null {
  const date = parseISO(iso);
  if (!date) return null;
  date.setDate(date.getDate() + Number(days || 0));
  return isoOf(date);
}

export function addMonthsISO(iso: string, months: number): string | null {
  const date = parseISO(iso);
  if (!date) return null;
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + Number(months || 0));
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return isoOf(date);
}

/**
 * Keeps the original day-of-month when possible:
 * Jan 31 → Feb 28 → Mar 31 (not Mar 28).
 */
export function addMonthsAnchored(iso: string, months: number, anchorDay?: number): string | null {
  const date = parseISO(iso);
  if (!date) return null;
  let anchor = Math.floor(Number(anchorDay));
  if (!Number.isFinite(anchor) || anchor < 1 || anchor > 31) anchor = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + Number(months || 0));
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(anchor, lastDay));
  return isoOf(date);
}

/** Whole days from `today` to `iso` (negative when `iso` is in the past). */
export function daysUntil(iso: string, today?: string): number | null {
  const target = parseISO(iso);
  const base = parseISO(today ?? todayISO());
  if (!target || !base) return null;
  return Math.round((target.getTime() - base.getTime()) / 86_400_000);
}
