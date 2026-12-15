'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { localDate, radarWeek, type RadarItem } from '../lib/radar';
import { tagsOf } from '../lib/genres';
import { regionName } from '../lib/showcase';
import { episodeLabel, shortWhere, STATUS_LABEL, titleOf } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { useFollows } from './useFollows';
import { useViewer } from './useViewer';

// Date-only strings are formatted in UTC so the label never shifts by a day.
const dayLabel = (date: string, style: 'long' | 'short') => {
  const d = new Date(`${date}T00:00Z`);
  if (style === 'long') return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(d);
  return `${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(d)} ${d.getUTCDate()}`; // "Fri 20": fits a phone row
};

const weekday = (date: string) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${date}T00:00Z`));

const timeLabel = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(instant));

// A day-only date belongs to the source's zone (e.g. Japan), which can be a day off from the viewer's, so say whose date it is.
const untimedLabel = ({ event }: RadarItem) => {
  const zone = event.window.precision === 'DAY' ? event.window.timezone : undefined;
  return <>Time TBA{zone && <span className="time-note">{event.region ? regionName(event) : zone.split('/').pop()!.replace(/_/g, ' ')} date</span>}</>;
};

// The zone's everyday name ("India Standard Time"), falling back to its IANA ID.
const zoneName = (zone: string, at: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value ?? zone;

// Only statuses that change what a fan should expect earn a word on the row; "Scheduled" is the default and goes unsaid.
const notable = (status: RadarItem['event']['status']) => status !== 'SCHEDULED';

// Busy days show the first few releases (in time order) and fold the rest, so the week stays scannable.
const DAY_PREVIEW = 8; // rows are one compact line each, so a full evening fits before the fold

/**
 * One release in the day's schedule: time, poster, title, the episode and where it airs, then Follow. Synopses live on
 * the title page; here a row only needs to say what is on and when, so a day scans at a glance.
 */
function Row({ item, zone, followed }: { item: RadarItem; zone: string; followed: boolean }) {
  const { event, anime } = item;
  const title = titleOf(anime);
  const what = [episodeLabel(event), tagsOf(anime).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
  return (
    <li className={followed ? 'row release-row followed' : 'row release-row'}>
      <p className="time">
        {item.instantUtc ? <><time dateTime={item.instantUtc}>{timeLabel(item.instantUtc, zone)}</time>{item.event.expectedTime && <span className="time-note">expected</span>}</> : untimedLabel(item)}
      </p>
      <Poster anime={anime} size="w154" title={title} />
      <div className="row-body">
        <h4 className="row-title"><Link prefetch={false} href={`/anime/${anime.slug}`}>{title}</Link></h4>
        {what && <p className="row-when">{what}</p>}
        <p className="row-meta">{shortWhere(event)}{notable(event.status) && ` · ${STATUS_LABEL[event.status]}`}</p>
      </div>
      <FollowButton animeId={anime.id} title={title} />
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
  const { ids, ready } = useFollows();
  const [mineOnly, setMineOnly] = useState(false);
  const mine = new Set(ids);
  const onlyMine = mineOnly && ids.length > 0;
  const week = radarWeek(seed, view.zone, view.now, weekOffset).map((d) => (onlyMine ? { ...d, items: d.items.filter((i) => mine.has(i.anime.id)) } : d));
  const today = localDate(view.now, view.zone);
  const hash = useHash();
  const shown = week.find((d) => hash === `#day-${d.date}`)?.date ?? week[0]!.date;
  const range = `${dayLabel(week[0]!.date, 'short')} – ${dayLabel(week[6]!.date, 'short')}`;

  return (
    <section id="radar" className="radar" aria-labelledby="radar-heading">
      <div className="radar-head">
        <div>
          <h2 id="radar-heading">{weekOffset === 0 ? 'This week’s Radar' : `Radar · ${range}`}</h2>
          <p className="zone">
            {view.local ? `Times in ${zoneName(view.zone, view.now)}.` : 'Times in Japan time until your local time loads.'}
            {/* TMDB lists only each show's next episode, so later weeks hold premieres and little else until they come closer. */}
            {weekOffset > 0 && ' Weeks ahead list premieres and each show’s next episode only, so they fill in as they get closer.'}
          </p>
        </div>
        <div className="week-nav">
          <button type="button" className="btn" onClick={() => setWeekOffset((w) => w - 1)}>← Previous week</button>
          {weekOffset !== 0 && <button type="button" className="btn" onClick={() => setWeekOffset(0)}>Back to this week</button>}
          <button type="button" className="btn" onClick={() => setWeekOffset((w) => w + 1)}>Next week →</button>
          {/* Shown once the browser's follows are known, and only to someone who follows something. */}
          {ready && ids.length > 0 && <button type="button" className="btn" aria-pressed={onlyMine} onClick={() => setMineOnly((m) => !m)}>My shows only</button>}
        </div>
      </div>

      <nav aria-label="Choose a day">
        <ul className="days day-strip">
          {week.map((day) => (
            <li key={day.date}>
              {/* A calendar strip: weekday, date, how many releases. Reads "Fri 20: 12 releases" to a screen reader. */}
              <a href={`#day-${day.date}`} aria-current={day.date === shown ? 'true' : undefined}>
                <span className="day-wd">{day.date === today ? 'Today' : weekday(day.date)}</span>{' '}
                <span className="day-num">{Number(day.date.slice(8))}</span>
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
              <ol>{day.items.slice(0, DAY_PREVIEW).map((item) => <Row key={item.event.id} item={item} zone={view.zone} followed={mine.has(item.anime.id)} />)}</ol>
              {day.items.length > DAY_PREVIEW && (
                // A native disclosure: works without JavaScript, and only extra titles hide behind it, never a day's facts.
                <details className="day-more">
                  <summary>Show {day.items.length - DAY_PREVIEW} more on {dayLabel(day.date, 'short')}</summary>
                  <ol>{day.items.slice(DAY_PREVIEW).map((item) => <Row key={item.event.id} item={item} zone={view.zone} followed={mine.has(item.anime.id)} />)}</ol>
                </details>
              )}
            </>
          ) : (
            <p className="empty">{onlyMine ? 'Nothing you follow.' : 'Nothing scheduled.'}</p>
          )}
        </section>
      ))}
    </section>
  );
}
