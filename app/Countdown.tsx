'use client';

import { useSyncExternalStore } from 'react';
import { approxTarget, countdownPhase, countdownTarget, type CountdownTarget } from '../lib/countdown';
import { countryName, HOME_ZONE } from '../lib/home';
import { daysUntil } from '../lib/showcase';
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
function Part({ value, label, short }: { value: string; label: string; short: string }) {
  return (
    <span className="cd-part">
      <span key={value} className="cd-digits">{value}</span>
      <span className="cd-unit-label"><span className="cd-unit-full">{label}</span><span className="cd-unit-short">{short}</span></span>
    </span>
  );
}

// What happens today, in words that stay true: a Japan TV broadcast "airs", it is not "out" for everyone (AGENTS.md).
const TODAY: Partial<Record<ReleaseEvent['kind'], string>> = { TV_BROADCAST: 'Airs today', STREAMING_RELEASE: 'Streams today', THEATRICAL_RELEASE: 'In cinemas today' };

const ONLY = { MONTH: 'Only the month is announced', SEASON: 'Only the season is announced', YEAR: 'Only the year is announced' } as const;
const SEASON_START = { WINTER: 'January', SPRING: 'April', SUMMER: 'July', FALL: 'October' } as const;
const THIS = { MONTH: 'this month', SEASON: 'this season', YEAR: 'this year' } as const;

const Sep = () => <span className="cd-sep" aria-hidden="true">:</span>;

/** "Thu, Feb 4, 2027": the line under the clock that says what it counts to. The region is in the
 *  hero facts just above ("TV broadcast in Japan"), so it is not repeated. */
function targetLine(event: ReleaseEvent, target: CountdownTarget, zone: string, local: boolean): string {
  const w = event.window;
  if (w.precision === 'MONTH' || w.precision === 'SEASON' || w.precision === 'YEAR') {
    const home = Object.keys(HOME_ZONE).find((c) => HOME_ZONE[c] === target.timezone);
    const where = home ? `, ${countryName(home)} time` : local ? ', your time' : '';
    const season = w.precision === 'SEASON' ? ` (${SEASON_START[w.season]} 1)` : '';
    return `Approximate · counting to the start of ${windowLabel(w, zone)}${season}${where}`;
  }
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
 * The featured-title countdown, for any release event. It runs DAYS : HOURS : MINUTES : SECONDS to an announced time;
 * when only the date is known it says how many days are left ("In 4 days · Japan date · time TBA"), no clock. On the day
 * it switches to a release-day state; after it, to a neutral "reached" state. It never declares a title released.
 * A month, season or year runs the same clock to the window's first moment (approxTarget), always labelled approximate
 * with what was announced; inside the window it says "expected this month". TBA gets no count at all.
 */
export function FeaturedCountdown({ event, zone, local, now }: { event: ReleaseEvent; zone: string; local: boolean; now: string }) {
  const target = countdownTarget(event) ?? approxTarget(event, zone);
  const second = useSecond(target !== null);

  if (!target) {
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
  if (state?.phase === 'WINDOW_OPEN') {
    const precision = target.precision ?? 'YEAR';
    return (
      <div className="cd">
        <p className="cd-word">{windowLabel(event.window, zone)}</p>
        <p className="cd-line">Expected {THIS[precision]} · {ONLY[precision].toLowerCase()}</p>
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

  // A date with no time (owner decision 2026-12-15): whole days, never a clock. Midnight in Japan is the afternoon of the day
  // before for much of the world, and a clock hitting zero then sent people looking for something that was not out.
  if (target.time === 'DAY_START') {
    const days = daysUntil(event, now, zone) ?? 0;
    return (
      <div className="cd">
        <p className="cd-word">{days <= 1 ? 'Tomorrow' : `In ${plural(days, 'day')}`}</p>
        <p className="cd-line">{[line, event.region && `${countryName(event.region)} date`, 'time TBA'].filter(Boolean).join(' · ')}</p>
      </div>
    );
  }

  // Before the browser clock is read, the frame holds its shape with dashes; the date line already says when.
  const left = state?.left;
  const parts = left
    ? [String(left.days), pad(left.hours), pad(left.minutes), pad(left.seconds)]
    : ['–', '––', '––', '––'];
  const spoken = left && `${target.precision ? 'About ' : ''}${plural(left.days, 'day')}, ${plural(left.hours, 'hour')} and ${plural(left.minutes, 'minute')} to go${target.precision ? ` until ${windowLabel(event.window, zone)} begins. ${ONLY[target.precision]}.` : ''}`;
  return (
    <div className="cd">
      <div className="cd-clock" role="timer" aria-label={spoken ?? 'Countdown loading'}>
        <span className="cd-clock-digits" aria-hidden="true">
          <Part value={parts[0]!} label="Days" short="Days" /><Sep />
          <Part value={parts[1]!} label="Hours" short="Hrs" /><Sep />
          <Part value={parts[2]!} label="Minutes" short="Min" /><Sep />
          <Part value={parts[3]!} label="Seconds" short="Sec" />
        </span>
      </div>
      <p className="cd-line">{line}</p>
      {target.precision && (
        <p className="cd-note">{ONLY[target.precision]}, so it can arrive any time {target.precision === 'YEAR' ? 'that year' : `in ${windowLabel(event.window, zone)}`}.</p>
      )}
    </div>
  );
}
