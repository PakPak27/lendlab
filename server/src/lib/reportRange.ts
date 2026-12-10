// F-12 (FR-17): report dates are whole days in Asia/Bangkok. Bangkok is UTC+7 all year (no daylight saving),
// so a day starts at 17:00 UTC on the day before. Pure functions; contract docs/sprints/sprint-3/F-12-reports.md §3.

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_RANGE_DAYS = 366;

// 'YYYY-MM-DD' that is a real calendar date -> UTC midnight of that date, else null.
function utcMidnight(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return ms;
}

// The first and last millisecond (as UTC instants) of the Bangkok days `from` .. `to`, both included.
export function bangkokDayBounds(from: string, to: string): { start: Date; end: Date } {
  const f = utcMidnight(from);
  const t = utcMidnight(to);
  if (f === null || t === null) throw new Error('bangkokDayBounds needs real YYYY-MM-DD dates.');
  return { start: new Date(f - BANGKOK_OFFSET_MS), end: new Date(t + DAY_MS - BANGKOK_OFFSET_MS - 1) };
}

// FR-17 / AC-12-04: null when the range is valid, else the field and message for a 400 VALIDATION_ERROR.
export function reportRangeError(from: string, to: string): { field: 'from' | 'to'; message: string } | null {
  const f = utcMidnight(from);
  if (f === null) return { field: 'from', message: 'Use a real date as YYYY-MM-DD.' };
  const t = utcMidnight(to);
  if (t === null) return { field: 'to', message: 'Use a real date as YYYY-MM-DD.' };
  if (f > t) return { field: 'to', message: '"From" must be on or before "To".' };
  if ((t - f) / DAY_MS + 1 > MAX_RANGE_DAYS) return { field: 'to', message: `The range can be at most ${MAX_RANGE_DAYS} days.` };
  return null;
}
