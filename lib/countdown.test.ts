import { describe, expect, it } from 'vitest';
import { countdown, countdownPhase, countdownTarget, zonedDayStart, approxTarget } from './countdown';
import type { ReleaseEvent } from './types';

describe('countdown', () => {
  it('splits the remaining time', () => {
    expect(countdown('2026-11-20T15:15:00Z', '2026-11-17T09:00:30Z')).toEqual({ days: 3, hours: 6, minutes: 14, seconds: 30 });
  });
  it('returns null at and after the instant', () => {
    expect(countdown('2026-11-20T15:15:00Z', '2026-11-20T15:15:00Z')).toBeNull();
    expect(countdown('2026-11-20T15:15:00Z', '2026-11-21T00:00:00Z')).toBeNull();
  });
  it('returns null for an unparseable instant instead of NaN', () => {
    expect(countdown('not a date', '2026-11-17T00:00:00Z')).toBeNull();
  });
});


const event = (window: ReleaseEvent['window'], extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({
  id: 'e', animeId: 'a', kind: 'TV_BROADCAST', window, status: 'SCHEDULED', region: 'JP', evidenceIds: [], updatedAt: '2026-12-06T00:00:00Z', ...extra,
});

describe('zonedDayStart', () => {
  it('finds midnight in Tokyo as the previous UTC evening', () => {
    expect(zonedDayStart('2027-02-04', 'Asia/Tokyo')).toBe('2027-02-03T15:00:00.000Z');
  });
  it('follows DST instead of a fixed offset', () => {
    expect(zonedDayStart('2027-03-14', 'America/New_York')).toBe('2027-03-14T05:00:00.000Z'); // DST starts at 2am that day
    expect(zonedDayStart('2027-03-15', 'America/New_York')).toBe('2027-03-15T04:00:00.000Z');
    expect(zonedDayStart('2027-11-07', 'America/New_York')).toBe('2027-11-07T04:00:00.000Z'); // DST ends at 2am that day
  });
  it('handles half-hour zones, zones ahead of UTC across a month end, and leap days', () => {
    expect(zonedDayStart('2027-01-01', 'Asia/Kolkata')).toBe('2026-12-31T18:30:00.000Z');
    expect(zonedDayStart('2028-02-29', 'Asia/Tokyo')).toBe('2028-02-28T15:00:00.000Z');
  });
});

describe('countdownTarget', () => {
  it('runs a date-only release to the start of its day in the release zone, and that day ends a day later', () => {
    expect(countdownTarget(event({ precision: 'DAY', localDate: '2027-02-04', timezone: 'Asia/Tokyo' }))).toEqual({
      startUtc: '2027-02-03T15:00:00.000Z', endUtc: '2027-02-04T15:00:00.000Z', time: 'DAY_START', timezone: 'Asia/Tokyo',
    });
  });
  it('keeps a leap day as one day', () => {
    const t = countdownTarget(event({ precision: 'DAY', localDate: '2028-02-29', timezone: 'Asia/Tokyo' }))!;
    expect([t.startUtc, t.endUtc]).toEqual(['2028-02-28T15:00:00.000Z', '2028-02-29T15:00:00.000Z']);
  });
  it('tells a confirmed time from one expected from a broadcast slot', () => {
    expect(countdownTarget(event({ precision: 'EXACT', instantUtc: '2027-01-10T14:30:00Z' }))?.time).toBe('CONFIRMED');
    expect(countdownTarget(event({ precision: 'EXACT', instantUtc: '2027-01-10T14:30:00Z' }, { expectedTime: true }))?.time).toBe('EXPECTED');
  });
  it('gives no clock for a date without a zone or a vague window', () => {
    expect(countdownTarget(event({ precision: 'DAY', localDate: '2027-02-04' }))).toBeNull();
    expect(countdownTarget(event({ precision: 'MONTH', year: 2027, month: 2 }))).toBeNull();
    expect(countdownTarget(event({ precision: 'SEASON', year: 2027, season: 'SPRING' }))).toBeNull();
    expect(countdownTarget(event({ precision: 'YEAR', year: 2027 }))).toBeNull();
    expect(countdownTarget(event({ precision: 'TBA' }))).toBeNull();
  });
});

describe('countdownPhase', () => {
  const day = countdownTarget(event({ precision: 'DAY', localDate: '2027-02-04', timezone: 'Asia/Tokyo' }))!;
  it('counts down to the start of the release day', () => {
    expect(countdownPhase(day, '2026-12-06T00:00:00Z')).toEqual({ phase: 'COUNTING', left: { days: 59, hours: 15, minutes: 0, seconds: 0 } });
    expect(countdownPhase(day, '2027-02-03T14:59:59Z')).toEqual({ phase: 'COUNTING', left: { days: 0, hours: 0, minutes: 0, seconds: 1 } });
  });
  it('switches to release day at midnight in the release zone, not the viewer’s, and never to released', () => {
    expect(countdownPhase(day, '2027-02-03T15:00:00Z')).toEqual({ phase: 'RELEASE_DAY' });
    expect(countdownPhase(day, '2027-02-04T14:59:59Z')).toEqual({ phase: 'RELEASE_DAY' });
    expect(countdownPhase(day, '2027-02-04T15:00:00Z')).toEqual({ phase: 'REACHED' });
  });
  it('marks an exact time reached at the instant, with no release-day phase', () => {
    const exact = countdownTarget(event({ precision: 'EXACT', instantUtc: '2027-01-10T14:30:00Z' }))!;
    expect(countdownPhase(exact, '2027-01-10T14:29:59Z').phase).toBe('COUNTING');
    expect(countdownPhase(exact, '2027-01-10T14:30:00Z')).toEqual({ phase: 'REACHED' });
  });
});

describe('approxTarget (month, season or year only)', () => {
  const ev = (window: ReleaseEvent['window'], region?: string): ReleaseEvent => ({ id: 'x', animeId: 'a', kind: 'TV_BROADCAST', window, status: 'ANNOUNCED', evidenceIds: [], updatedAt: '2026-12-12T00:00:00Z', ...(region && { region }) });
  it('counts to the first moment of the month in Japan time for a Japan release', () => {
    expect(approxTarget(ev({ precision: 'MONTH', year: 2027, month: 7 }, 'JP'), 'America/New_York'))
      .toEqual({ startUtc: '2027-06-30T15:00:00.000Z', endUtc: '2027-07-31T15:00:00.000Z', time: 'WINDOW_START', timezone: 'Asia/Tokyo', precision: 'MONTH' });
  });
  it("uses the viewer's zone when the region is unknown, the season's first month and January 1 for a year", () => {
    expect(approxTarget(ev({ precision: 'SEASON', year: 2027, season: 'SPRING' }), 'UTC')?.startUtc).toBe('2027-04-01T00:00:00.000Z');
    expect(approxTarget(ev({ precision: 'YEAR', year: 2028 }), 'Asia/Kolkata')?.startUtc).toBe('2027-12-31T18:30:00.000Z');
  });
  it('is open for the whole window, then reached', () => {
    const t = approxTarget(ev({ precision: 'MONTH', year: 2027, month: 7 }, 'JP'), 'UTC')!;
    expect(countdownPhase(t, '2027-06-30T14:59:59Z').phase).toBe('COUNTING');
    expect(countdownPhase(t, '2027-07-15T00:00:00Z')).toEqual({ phase: 'WINDOW_OPEN' });
    expect(countdownPhase(t, '2027-08-01T00:00:00Z')).toEqual({ phase: 'REACHED' });
  });
  it('gives nothing for TBA or for windows with a real day', () => {
    expect(approxTarget(ev({ precision: 'TBA' }), 'UTC')).toBeNull();
    expect(approxTarget(ev({ precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' }), 'UTC')).toBeNull();
  });
});
