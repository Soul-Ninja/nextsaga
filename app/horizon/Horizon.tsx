'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { tagsOf } from '../../lib/genres';
import { horizonGroups, type Bucket } from '../../lib/horizon';
import { daysUntil, genreCounts, regionName, releaseLabel, releaseType, tileWhen, type Highlight, type ReleaseType } from '../../lib/showcase';
import type { Anime } from '../../lib/types';
import { titleOf, upcomingFor } from '../../lib/universe';
import { FollowButton } from '../FollowButton';
import { Poster } from '../Poster';
import { ReleaseCard } from '../ReleaseCard';
import { useSeed } from '../SeedProvider';
import { useViewer } from '../useViewer';

const FORMAT_LABELS: Record<NonNullable<Anime['format']>, string> = {
  TV: 'TV', MOVIE: 'Movies', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'Specials',
};
// The season strip's two lines for groups that have no "This season"-style name of their own.
const STRIP: Partial<Record<Bucket, [kicker: string, name: string]>> = { LATER: ['Later', 'Further out'], TBA: ['Date not announced', 'TBA'] };

// Inside a season: premieres first, as a detailed list (the part fans browse for), then ongoing weekly episodes as a short list.
const KINDS: Array<{ key: ReleaseType | 'EPISODE'; label: string }> = [
  { key: 'NEW_SERIES', label: 'New series' },
  { key: 'NEW_SEASON', label: 'New seasons' },
  { key: 'MOVIE', label: 'Movies' },
  { key: 'EPISODE', label: 'Episodes airing' },
];
const EPISODE_PREVIEW = 6;
const GENRE_CHIPS = 14;

const SEASON_SHORT = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' } as const;

/**
 * The release date as a calendar badge, exactly as precise as the source: "DEC 23" for a day, "JUL" over 2027 for a
 * month, the season or the year alone, or TBA. Never a day the source did not give.
 */
function DateBadge({ item, zone, now }: { item: Highlight; zone: string; now: string }) {
  const w = item.next.window;
  const fmt = (date: Date, tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: tz, ...o }).format(date);
  let top = '';
  let big = '';
  if (w.precision === 'EXACT' || w.precision === 'DAY') {
    const [date, tz] = w.precision === 'EXACT' ? [new Date(w.instantUtc), zone] : [new Date(`${w.localDate}T00:00Z`), 'UTC'];
    top = fmt(date, tz, { month: 'short' });
    big = fmt(date, tz, { day: 'numeric' });
  } else if (w.precision === 'MONTH') {
    top = String(w.year);
    big = fmt(new Date(Date.UTC(w.year, w.month - 1, 1)), 'UTC', { month: 'short' });
  } else if (w.precision === 'SEASON') {
    top = String(w.year);
    big = SEASON_SHORT[w.season];
  } else {
    big = w.precision === 'YEAR' ? String(w.year) : 'TBA';
  }
  const days = daysUntil(item.next, now, zone);
  const soon = days === null || days < 0 ? null : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`;
  return (
    <span className={`date-badge date-${w.precision.toLowerCase()}`} aria-hidden="true">
      {top && <span className="date-top">{top}</span>}
      <span className="date-big">{big}</span>
      {soon && <span className="date-soon">{soon}</span>}
    </span>
  );
}

/** A premiere on Horizon: date badge, poster, title, studio and synopsis, what it is and its genres, then Follow. */
function HorizonRow({ item, zone, now }: { item: Highlight; zone: string; now: string }) {
  const { anime, next } = item;
  const title = titleOf(anime);
  const studio = anime.studios?.[0];
  return (
    <li className="horizon-row">
      <DateBadge item={item} zone={zone} now={now} />
      <span className="horizon-poster"><Poster anime={anime} size="w154" title={title} /></span>
      <div className="horizon-body">
        <h4 className="horizon-title"><Link prefetch={false} href={`/anime/${anime.slug}`}>{title}</Link></h4>
        <p className="sr-only">{tileWhen(next, zone)}</p>
        {(studio || anime.overview) && (
          <p className="horizon-overview">{studio && <span className="horizon-studio">{studio}</span>}{studio && anime.overview && ' — '}{anime.overview}</p>
        )}
        <ul className="horizon-tags" aria-label="About this release">
          <li className="tag-kind">{releaseLabel(item)}</li>
          <li>{next.kind === 'THEATRICAL_RELEASE' ? 'Cinemas' : 'TV'} in {regionName(next)}</li>
          {tagsOf(anime).slice(0, 3).map((g) => <li key={g}>{g}</li>)}
        </ul>
      </div>
      <FollowButton animeId={anime.id} title={title} />
    </li>
  );
}

const plural = (n: number) => `${n} ${n === 1 ? 'title' : 'titles'}`;

/**
 * Everything coming up, by when it can happen. Filters for season, format and genre, then
 * each season as its own section: new series, new seasons and films as dated rows, weekly episodes as a compact list.
 * Dates stay exactly as precise as the source, and the filters are plain links, so all of it works without JavaScript.
 */
export function Horizon({ format: param, genre: genreParam, season: seasonParam, builtAt }: { format?: string; genre?: string; season?: string; builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  // Only offer formats that exist in the data, so no filter can lead to a guaranteed empty page.
  const FORMATS = [...new Set(seed.anime.flatMap((a) => a.format ?? []))];

  const format = FORMATS.find((f) => f === param); // ignore unknown values instead of showing nothing
  const href = (f?: string, g?: string, s = seasonParam) => {
    const q = new URLSearchParams({ ...(f && { format: f }), ...(g && { genre: g }), ...(s && { season: s }) }).toString();
    return q ? `/horizon?${q}` : '/horizon';
  };
  const ofFormat = upcomingFor(seed, seed.anime.filter((a) => !format || a.format === format).map((a) => a.id), view.now)
    .filter((i): i is Highlight => i.next !== undefined);
  const genres = genreCounts(ofFormat);
  const genre = genres.some((g) => g.genre === genreParam) ? genreParam : undefined;
  const chips = genres.slice(0, GENRE_CHIPS);
  if (genre && !chips.some((c) => c.genre === genre)) chips.push(genres.find((g) => g.genre === genre)!); // keep the chosen one visible

  const items = genre ? ofFormat.filter((i) => tagsOf(i.anime).includes(genre)) : ofFormat;

  // On phones the genre row scrolls sideways; bring the chosen genre into view so the active filter is visible.
  useEffect(() => {
    if (genre) document.querySelector('.genre-chips a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [genre]);
  const groups = horizonGroups(items, view.now).filter((g) => g.items.length > 0);
  const season = groups.find((g) => g.bucket === seasonParam); // every season when none, or an empty one, is chosen

  return (
    <section aria-labelledby="horizon-heading" className="horizon">
      <h1 id="horizon-heading">Horizon</h1>
      <p className="zone">
        Everything coming up, grouped by season.
        {!view.local && ' Exact times are in Japan time until the page finishes loading.'}
      </p>

      {groups.length > 0 && (
        <nav aria-label="Filter by season" className="season-strip">
          <ul>
            {groups.map((g) => {
              const [kicker, name] = g.season ? [g.label, g.season] : STRIP[g.bucket] ?? ['Coming up', g.label];
              return (
                <li key={g.bucket}>
                  <Link href={href(format, genre, g.bucket)} scroll={false} aria-current={g === season ? 'true' : undefined}>
                    <span className="season-label">{kicker}</span>
                    <span className="season-name">{name}</span>
                    <span className="season-count">{plural(g.items.length)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <div className="horizon-filters">
        <nav aria-label="Filter by format">
          <ul className="days">
            {[undefined, ...FORMATS].map((f) => (
              <li key={f ?? 'all'}>
                <Link href={href(f, genre)} aria-current={f === format ? 'true' : undefined}>{f ? FORMAT_LABELS[f] : 'All'}</Link>
              </li>
            ))}
          </ul>
        </nav>
        {chips.length > 0 && (
          <nav aria-label="Filter by genre">
            <ul className="chips genre-chips">
              <li><Link href={href(format)} aria-current={!genre ? 'true' : undefined}>All genres</Link></li>
              {chips.map(({ genre: g, count }) => (
                <li key={g}>
                  <Link href={href(format, g)} aria-current={g === genre ? 'true' : undefined}>
                    {g}<span className="sr-only">: </span><span className="count">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      {groups.length === 0 && <p className="empty">No upcoming titles match this filter.</p>}
      {(season ? [season] : groups).map((g) => {
        return (
          <section key={g.bucket} id={`h-${g.bucket}`} className="horizon-bucket" aria-labelledby={`h-${g.bucket}-heading`}>
            <div className="bucket-head">
              <h2 id={`h-${g.bucket}-heading`}>{g.label}</h2>
              <p className="bucket-sub">{[g.season, plural(g.items.length)].filter(Boolean).join(' · ')}</p>
              {season && <Link href={href(format, genre, '')} scroll={false}>Show all seasons</Link>}
            </div>
            {KINDS.map(({ key, label }) => {
              const list = (g.items as Highlight[]).filter((i) => (releaseType(i) ?? 'EPISODE') === key);
              if (list.length === 0) return null;
              const id = `h-${g.bucket}-${key.toLowerCase()}`;
              return (
                <section key={key} className="horizon-group" aria-labelledby={id}>
                  <h3 id={id}>{label} <span className="count">{list.length}</span></h3>
                  {key === 'EPISODE' ? (
                    <>
                      <ul className="cards">{list.slice(0, EPISODE_PREVIEW).map((item) => <ReleaseCard key={item.anime.id} item={item} zone={view.zone} />)}</ul>
                      {list.length > EPISODE_PREVIEW && (
                        <details className="day-more">
                          <summary>Show {list.length - EPISODE_PREVIEW} more {list.length - EPISODE_PREVIEW === 1 ? 'episode' : 'episodes'}</summary>
                          <ul className="cards">{list.slice(EPISODE_PREVIEW).map((item) => <ReleaseCard key={item.anime.id} item={item} zone={view.zone} />)}</ul>
                        </details>
                      )}
                    </>
                  ) : (
                    <ul className="horizon-list">{list.map((item) => <HorizonRow key={item.anime.id} item={item} zone={view.zone} now={view.now} />)}</ul>
                  )}
                </section>
              );
            })}
          </section>
        );
      })}
    </section>
  );
}
