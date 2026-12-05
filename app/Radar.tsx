'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { localDate, radarWeek, type RadarItem } from '../lib/radar';
import { regionName } from '../lib/showcase';
import { STATUS_LABEL, titleOf, whereLabel } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { useViewer } from './useViewer';

// Date-only strings are formatted in UTC so the label never shifts by a day.
const dayLabel = (date: string, style: 'long' | 'short') => {
  const d = new Date(`${date}T00:00Z`);
  if (style === 'long') return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(d);
  return `${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(d)} ${d.getUTCDate()}`; // "Fri 20": fits a phone row
};

const timeLabel = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(instant));

// A day-only date belongs to the source's zone (e.g. Japan), which can be a day off from the viewer's, so say whose date it is.
const untimedLabel = ({ event }: RadarItem) => {
  const zone = event.window.precision === 'DAY' ? event.window.timezone : undefined;
  return <>Time TBA{zone && <span className="meta"> {event.region ? regionName(event) : zone.split('/').pop()!.replace(/_/g, ' ')} date</span>}</>;
};

// The zone's everyday name ("India Standard Time"), falling back to its IANA ID.
const zoneName = (zone: string, at: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value ?? zone;

// Only statuses that change what a fan should expect earn a word on the row; "Scheduled" is the default and goes unsaid.
const notable = (status: RadarItem['event']['status']) => status !== 'SCHEDULED';

// Busy days show the first few releases (in time order) and fold the rest, so the week stays scannable.
const DAY_PREVIEW = 4;

function Row({ item, zone }: { item: RadarItem; zone: string }) {
  const { event, anime } = item;
  const title = titleOf(anime);
  return (
    <li className="row">
      <p className="time">
        {item.instantUtc ? <><time dateTime={item.instantUtc}>{timeLabel(item.instantUtc, zone)}</time>{item.event.expectedTime && <span className="meta"> expected</span>}</> : untimedLabel(item)}
      </p>
      <Poster anime={anime} size="w154" title={title} />
      <div className="row-body">
        <h4>
          <Link href={`/anime/${anime.slug}`}>{title}</Link>
          {event.season !== undefined && ` · Season ${event.season}`}
          {event.episode !== undefined && ` · Episode ${event.episode}`}
        </h4>
        {anime.genres && anime.genres.length > 0 && <p className="meta">{anime.genres.join(' · ')}</p>}
        {anime.overview && <p className="overview">{anime.overview}</p>}
        <p className="meta">{whereLabel(event)}{notable(event.status) && ` · ${STATUS_LABEL[event.status]}`}</p>
        <FollowButton animeId={anime.id} title={title} />
      </div>
    </li>
  );
}

// The chosen day lives in the address (#day-YYYY-MM-DD) so CSS can show it without JavaScript; this mirrors it for aria-current.
const subscribeHash = (onChange: () => void) => { window.addEventListener('hashchange', onChange); return () => window.removeEventListener('hashchange', onChange); };
const useHash = () => useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');

export function Radar({ builtAt }: { builtAt: string }) {
  const seed = useSeed(); // shortcut: all upcoming data ships to the browser so it can regroup by local day; filter server-side once it grows.
  const view = useViewer(builtAt);
  const [weekOffset, setWeekOffset] = useState(0);
  const week = radarWeek(seed, view.zone, view.now, weekOffset);
  const today = localDate(view.now, view.zone);
  const hash = useHash();
  const shown = week.find((d) => hash === `#day-${d.date}`)?.date ?? week[0]!.date;
  const range = `${dayLabel(week[0]!.date, 'short')} – ${dayLabel(week[6]!.date, 'short')}`;

  return (
    <section id="radar" className="radar" aria-labelledby="radar-heading">
      <h2 id="radar-heading">{weekOffset === 0 ? 'This week’s Radar' : `Radar · ${range}`}</h2>
      <p className="zone">
        {view.local ? `Times in ${zoneName(view.zone, view.now)}.` : 'Times in Japan time until your local time loads.'}
      </p>

      <div className="week-nav">
        <button type="button" className="btn" onClick={() => setWeekOffset((w) => w - 1)}>← Previous week</button>
        {weekOffset !== 0 && <button type="button" className="btn" onClick={() => setWeekOffset(0)}>This week</button>}
        <button type="button" className="btn" onClick={() => setWeekOffset((w) => w + 1)}>Next week →</button>
      </div>

      <nav aria-label="Choose a day">
        <ul className="days">
          {week.map((day) => (
            <li key={day.date}>
              <a href={`#day-${day.date}`} aria-current={day.date === shown ? 'true' : undefined}>
                {day.date === today ? 'Today' : dayLabel(day.date, 'short')}
                <span className="sr-only">: </span><span className="count">{day.items.length}</span>
                <span className="sr-only"> {day.items.length === 1 ? 'release' : 'releases'}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {week.map((day, i) => (
        <section key={day.date} id={`day-${day.date}`} className={i === 0 ? 'day day-default' : 'day'} aria-labelledby={`day-${day.date}-heading`}>
          <h3 id={`day-${day.date}-heading`}>{day.date === today ? 'Today · ' : ''}{dayLabel(day.date, 'long')}</h3>
          {day.items.length > 0 ? (
            <>
              <ol>{day.items.slice(0, DAY_PREVIEW).map((item) => <Row key={item.event.id} item={item} zone={view.zone} />)}</ol>
              {day.items.length > DAY_PREVIEW && (
                // A native disclosure: works without JavaScript, and only extra titles hide behind it, never a day's facts.
                <details className="day-more">
                  <summary>Show {day.items.length - DAY_PREVIEW} more on {dayLabel(day.date, 'short')}</summary>
                  <ol>{day.items.slice(DAY_PREVIEW).map((item) => <Row key={item.event.id} item={item} zone={view.zone} />)}</ol>
                </details>
              )}
            </>
          ) : (
            <p className="empty">Nothing scheduled.</p>
          )}
        </section>
      ))}
    </section>
  );
}
