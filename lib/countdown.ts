import { HOME_ZONE } from './home';
import type { ReleaseEvent } from './types';
import { span } from './universe';

export interface Countdown { days: number; hours: number; minutes: number; seconds: number }

/** Time left until an exact instant; null once it has passed. */
export function countdown(targetUtc: string, now: string): Countdown | null {
  const total = Math.floor((Date.parse(targetUtc) - Date.parse(now)) / 1000);
  if (!(total > 0)) return null;
  return { days: Math.floor(total / 86_400), hours: Math.floor((total % 86_400) / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

/** Milliseconds a zone is ahead of UTC at an instant, read from Intl so DST and historical offsets are right. */
function zoneOffset(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(instant)).map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!) - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant a calendar day (YYYY-MM-DD) begins in an IANA zone. Never a fixed offset from JST. */
export function zonedDayStart(localDate: string, timeZone: string): string {
  const wall = Date.parse(`${localDate}T00:00Z`);
  let instant = wall - zoneOffset(wall, timeZone);
  instant = wall - zoneOffset(instant, timeZone); // second pass settles a DST change between the guess and the answer
  return new Date(instant).toISOString();
}

const nextDay = (localDate: string) => new Date(Date.parse(`${localDate}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * What a featured countdown runs to, and how much the source says about the time:
 * - CONFIRMED: an announced exact time.
 * - EXPECTED: an exact time inferred from a weekly broadcast slot, not announced for this release.
 * - DAY_START: only the date is known, so the clock runs to the start of that day in the release's own zone.
 * Null when the source gives no single day (month, season, year, TBA) or a date without a zone, which cannot be
 * placed on a clock honestly.
 */
export type CountdownTarget = {
  startUtc: string; // the countdown ends here
  endUtc: string; // the release day (or moment) is over here
  time: 'CONFIRMED' | 'EXPECTED' | 'DAY_START' | 'WINDOW_START';
  timezone?: string;
  precision?: 'MONTH' | 'SEASON' | 'YEAR'; // WINDOW_START only: how much the source announced
};

export function countdownTarget(event: ReleaseEvent): CountdownTarget | null {
  const w = event.window;
  if (w.precision === 'EXACT') {
    return { startUtc: w.instantUtc, endUtc: w.instantUtc, time: event.expectedTime ? 'EXPECTED' : 'CONFIRMED', timezone: w.timezone };
  }
  if (w.precision === 'DAY' && w.timezone) {
    return { startUtc: zonedDayStart(w.localDate, w.timezone), endUtc: zonedDayStart(nextDay(w.localDate), w.timezone), time: 'DAY_START', timezone: w.timezone };
  }
  return null;
}

/**
 * An approximate countdown for a window with no single day (owner decision 2026-12-12): it runs to the first moment of
 * the announced month, season or year (start of July 2027, Spring = April, a year = January 1), in Japan time for a
 * Japan release (Korea's or China's for theirs) and otherwise in the viewer's zone. WINDOW_START marks it so every display says it is approximate and
 * never presents that moment as the release date. Null for TBA and for windows countdownTarget already handles.
 */
export function approxTarget(event: ReleaseEvent, viewerZone: string): CountdownTarget | null {
  const w = event.window;
  if (w.precision !== 'MONTH' && w.precision !== 'SEASON' && w.precision !== 'YEAR') return null;
  const [start, end] = span(w)!;
  const zone = (event.region && HOME_ZONE[event.region]) || viewerZone;
  return { startUtc: zonedDayStart(start, zone), endUtc: zonedDayStart(end, zone), time: 'WINDOW_START', timezone: zone, precision: w.precision };
}

/**
 * Where a countdown stands. RELEASE_DAY is the listed day in progress with no announced time, and REACHED means the
 * listed time or day is behind us. Neither says the title is out: only a source can confirm availability.
 */
export type CountdownPhase =
  | { phase: 'COUNTING'; left: Countdown }
  | { phase: 'RELEASE_DAY' }
  | { phase: 'WINDOW_OPEN' } // inside the announced month, season or year, day still unknown
  | { phase: 'REACHED' };

export function countdownPhase(target: CountdownTarget, now: string): CountdownPhase {
  const left = countdown(target.startUtc, now);
  if (left) return { phase: 'COUNTING', left };
  if (target.time === 'DAY_START' && Date.parse(now) < Date.parse(target.endUtc)) return { phase: 'RELEASE_DAY' };
  if (target.time === 'WINDOW_START' && Date.parse(now) < Date.parse(target.endUtc)) return { phase: 'WINDOW_OPEN' };
  return { phase: 'REACHED' };
}
