// F-12 (Sprint 3), TEST-12-05 / AC-12-02: report dates are whole days in Asia/Bangkok (UTC+7, no DST),
// contract docs/sprints/sprint-3/F-12-reports.md §3 (FR-17).
import { describe, expect, it } from 'vitest';
import { bangkokDayBounds, reportRangeError } from '../../src/lib/reportRange.js';

describe('bangkokDayBounds (FR-17)', () => {
  it('Bangkok day bounds: 2026-11-10 .. 2026-11-20 is 09 Nov 17:00Z .. 20 Nov 16:59:59.999Z (TEST-12-05)', () => {
    const { start, end } = bangkokDayBounds('2026-11-10', '2026-11-20');
    expect(start.toISOString()).toBe('2026-11-09T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-11-20T16:59:59.999Z');
  });

  it('a single day covers 00:00 to 23:59:59.999 Bangkok time', () => {
    const { start, end } = bangkokDayBounds('2026-12-01', '2026-12-01');
    expect(start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T16:59:59.999Z');
  });

  it('crosses a month and a year end without daylight-saving shifts', () => {
    const { start, end } = bangkokDayBounds('2026-12-31', '2027-01-01');
    expect(start.toISOString()).toBe('2026-12-30T17:00:00.000Z');
    expect(end.toISOString()).toBe('2027-01-01T16:59:59.999Z');
  });
});

describe('reportRangeError (FR-17, AC-12-04)', () => {
  it.each([
    ['a normal range', '2026-11-10', '2026-11-20', null],
    ['one day', '2026-11-10', '2026-11-10', null],
    ['366 days (a leap year)', '2028-01-01', '2028-12-31', null],
  ])('%s is accepted', (_name, from, to, expected) => {
    expect(reportRangeError(from, to)).toBe(expected);
  });

  it.each([
    ['from after to', '2026-11-20', '2026-11-10', 'to', '"From" must be on or before "To".'],
    ['367 days', '2026-01-01', '2027-01-02', 'to', 'The range can be at most 366 days.'],
  ])('%s is refused', (_name, from, to, field, message) => {
    expect(reportRangeError(from, to)).toEqual({ field, message });
  });

  it.each(['2026-02-30', '2026-13-01', '2026-11-1', '20261110', '2026/11/10', ''])('"%s" is not a date', (bad) => {
    expect(reportRangeError(bad, '2026-11-20')).toEqual({ field: 'from', message: 'Use a real date as YYYY-MM-DD.' });
    expect(reportRangeError('2026-11-10', bad)).toEqual({ field: 'to', message: 'Use a real date as YYYY-MM-DD.' });
  });
});
