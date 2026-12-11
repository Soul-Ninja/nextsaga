'use client';

import { useSyncExternalStore } from 'react';
import { countdownPhase, countdownTarget, type CountdownTarget } from '../lib/countdown';
import { daysUntil, windowCountdown } from '../lib/showcase';
import type { ReleaseEvent } from '../lib/types';
import { whenLabel, windowLabel } from '../lib/universe';

// One shared clock that ticks on each whole second while something is subscribed. The server has no clock to offer
// (null), so pre-rendered HTML never shows seconds that are already wrong by the time the page arrives.
const subscribeSecond = (onTick: () => void) => {
  let timer: ReturnType<typeof setTimeout>;
  const next = () => { timer = setTimeout(() => { onTick(); next(); }, 1000 - (Date.now() % 1000) + 5); };
  next();
  return () => clearTimeout(timer);
};
const noSubscription = () => () => {};
const currentSecond = () => Math.floor(Date.now() / 1000);
const useSecond = (enabled: boolean) => useSyncExternalStore(enabled ? subscribeSecond : noSubscription, currentSecond, () => null);

const pad = (n: number) => String(n).padStart(2, '0');
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** One digit group. Keyed by its value, so only a group whose number changed replays the short settle-in. */
function Part({ value, label }: { value: string; label: string }) {
  return (
    <span className="cd-part">
      <span key={value} className="cd-digits">{value}</span>
      <span className="cd-unit-label">{label}</span>
    </span>
  );
}

// What happens today, in words that stay true: a Japan TV broadcast "airs", it is not "out" for everyone (AGENTS.md).
const TODAY: Partial<Record<ReleaseEvent['kind'], string>> = { TV_BROADCAST: 'Airs today', STREAMING_RELEASE: 'Streams today', THEATRICAL_RELEASE: 'In cinemas today' };

const ONLY = { MONTH: 'Only the month is announced', SEASON: 'Only the season is announced', YEAR: 'Only the year is announced' } as const;
const SEASON_START = { WINTER: 'January', SPRING: 'April', SUMMER: 'July', FALL: 'October' } as const;

const Sep = () => <span className="cd-sep" aria-hidden="true">:</span>;

/** "Thu, Feb 4, 2027": the line under the clock that says what it counts to. The region is in the
 *  hero facts just above ("TV broadcast in Japan"), so it is not repeated. */
function targetLine(event: ReleaseEvent, target: CountdownTarget, zone: string, local: boolean): string {
  const w = event.window;
  if (w.precision === 'DAY') {
    const date = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
      .format(new Date(`${w.localDate}T00:00Z`)); // a calendar date, so no zone shift
    return date; // owner decision 2026-12-10: an unknown time goes unsaid; the clock counts to the day's start
  }
  const when = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    .format(new Date(target.startUtc));
  return [`${when} ${local ? 'your time' : 'Japan time'}`, target.time === 'EXPECTED' && 'Expected time, not yet confirmed'].filter(Boolean).join(' · ');
}

/**
 * The featured-title countdown, for any release event. It runs DAYS : HOURS : MINUTES : SECONDS to an announced time,
 * or to the start of the listed day in the release's own zone when only the date is known, and says which. On the day
 * it switches to a release-day state; after it, to a neutral "reached" state. It never declares a title released.
 * A month, season or year counts whole days to the window's first day, marked approximate (windowCountdown); TBA
 * gets no count at all. None of these ever shows hours or seconds, which would invent a time.
 */
export function FeaturedCountdown({ event, zone, local, now }: { event: ReleaseEvent; zone: string; local: boolean; now: string }) {
  const target = countdownTarget(event);
  const second = useSecond(target !== null);

  if (!target) {
    const approx = windowCountdown(event, now, zone);
    const label = windowLabel(event.window, zone);
    if (approx?.phase === 'BEFORE') {
      // Days only: hours and seconds would claim a precision the source never gave.
      return (
        <div className="cd">
          <div className="cd-clock" role="timer" aria-label={`About ${plural(approx.days, 'day')} until ${label} begins. ${ONLY[approx.precision]}.`}>
            <span className="cd-clock-digits" aria-hidden="true">
              <Part value={String(approx.days)} label={approx.days === 1 ? 'Day' : 'Days'} />
            </span>
          </div>
          <p className="cd-line">Approximate · counting to the start of {label}{event.window.precision === 'SEASON' && `, ${SEASON_START[event.window.season]} ${event.window.year}`}</p>
          <p className="cd-note">{ONLY[approx.precision]}, so it can arrive any time {approx.precision === 'YEAR' ? 'that year' : `in ${label}`}.</p>
        </div>
      );
    }
    if (approx?.phase === 'DURING') {
      return (
        <div className="cd">
          <p className="cd-word">{label}</p>
          <p className="cd-line">Expected {approx.precision === 'MONTH' ? 'this month' : approx.precision === 'SEASON' ? 'this season' : 'this year'} · {ONLY[approx.precision].toLowerCase()}</p>
        </div>
      );
    }
    const days = daysUntil(event, now, zone);
    if (days !== null && days >= 0) {
      return (
        <div className="cd">
          <p className="cd-word">{days === 0 ? 'Today' : plural(days, 'day')}</p>
          <p className="cd-line">{whenLabel(event, zone)}</p>
        </div>
      );
    }
    return (
      <div className="cd">
        <p className="cd-word">{event.window.precision === 'TBA' ? 'Date not announced' : whenLabel(event, zone)}</p>
        {event.window.precision !== 'TBA' && <p className="cd-line">No exact date yet</p>}
      </div>
    );
  }

  const line = targetLine(event, target, zone, local);
  const state = second === null ? null : countdownPhase(target, new Date(second * 1000).toISOString());

  if (state?.phase === 'RELEASE_DAY') {
    return (
      <div className="cd">
        {/* Where it happens is already in the hero facts just above, so the words stand alone. */}
        <p className="cd-word cd-live">{TODAY[event.kind] ?? 'Today'}</p>
      </div>
    );
  }
  if (state?.phase === 'REACHED') {
    return (
      <div className="cd">
        <p className="cd-word">{target.time === 'DAY_START' ? 'Release date passed' : 'Scheduled time reached'}</p>
        <p className="cd-line">
          {target.time === 'DAY_START' ? 'See release details for where it can be watched.' : 'The scheduled time has passed. See release details for where it can be watched.'}
        </p>
      </div>
    );
  }

  // Before the browser clock is read, the frame holds its shape with dashes; the date line already says when.
  const left = state?.left;
  const parts = left
    ? [String(left.days), pad(left.hours), pad(left.minutes), pad(left.seconds)]
    : ['–', '––', '––', '––'];
  const spoken = left && `${plural(left.days, 'day')}, ${plural(left.hours, 'hour')} and ${plural(left.minutes, 'minute')} to go`;
  return (
    <div className="cd">
      <div className="cd-clock" role="timer" aria-label={spoken ?? 'Countdown loading'}>
        <span className="cd-clock-digits" aria-hidden="true">
          <Part value={parts[0]!} label="Days" /><Sep />
          <Part value={parts[1]!} label="Hours" /><Sep />
          <Part value={parts[2]!} label="Minutes" /><Sep />
          <Part value={parts[3]!} label="Seconds" />
        </span>
      </div>
      <p className="cd-line">{line}</p>
    </div>
  );
}
