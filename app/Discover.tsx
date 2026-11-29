'use client';

import Link from 'next/link';
import { horizonGroups } from '../lib/horizon';
import { anticipated, genreCounts, pickFeatured, releaseType, upcomingHighlights, type Highlight, type ReleaseType } from '../lib/showcase';
import type { Seed } from '../lib/types';
import { Rail } from './Rail';
import { useSeed } from './SeedProvider';
import { useViewer } from './useViewer';

const RAIL_SIZE = 12;

// Ranked premieres, minus the hero title. Shared by both home-page halves so they never repeat a title.
function lists(seed: Seed, now: string) {
  const heroId = pickFeatured(seed, now)?.item.anime.id;
  const ranked = anticipated(upcomingHighlights(seed, now)).filter((h) => h.anime.id !== heroId);
  const top = ranked.slice(0, RAIL_SIZE);
  const shown = new Set(top.map((h) => h.anime.id));
  const ofType = (type: ReleaseType): Highlight[] => ranked.filter((h) => !shown.has(h.anime.id) && releaseType(h) === type).slice(0, RAIL_SIZE);
  return { top, seasons: ofType('NEW_SEASON'), movies: ofType('MOVIE'), series: ofType('NEW_SERIES') };
}

const POPULARITY_NOTE = 'Series, season and film premieres, ranked by TMDB’s popularity score. Not a count of fans.';

export function AnticipatedRail({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { top } = lists(seed, view.now);
  return <Rail id="anticipated-heading" title="Most anticipated" note={seed.fictional ? undefined : POPULARITY_NOTE} items={top} zone={view.zone} more={{ href: '/horizon', label: 'All upcoming' }} />;
}

export function MoreRails({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { seasons, movies, series } = lists(seed, view.now);
  return (
    <>
      <Rail id="seasons-heading" title="Returning seasons" items={seasons} zone={view.zone} more={{ href: '/horizon?format=TV', label: 'All TV' }} />
      <Rail id="movies-heading" title="Movies" items={movies} zone={view.zone} more={{ href: '/horizon?format=MOVIE', label: 'All movies' }} />
      <Rail id="series-heading" title="New series" items={series} zone={view.zone} more={{ href: '/horizon?format=TV', label: 'All TV' }} />
    </>
  );
}

/** Ways into Horizon: by when (season buckets) and by genre, with how many upcoming titles each holds. */
export function Explore({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const items = upcomingHighlights(seed, view.now);
  const groups = horizonGroups(items, view.now).filter((g) => g.items.length > 0);
  const genres = genreCounts(items).slice(0, 12);
  if (groups.length === 0) return null;
  return (
    <section className="explore" aria-labelledby="explore-heading">
      <h2 id="explore-heading">Explore what’s coming</h2>
      <h3>By season</h3>
      <ul className="explore-list">
        {groups.map((g) => (
          <li key={g.bucket}>
            <Link href={`/horizon#h-${g.bucket}`}>{g.heading}</Link>
            <span className="count"><span className="sr-only">Titles: </span>{g.items.length}</span>
          </li>
        ))}
      </ul>
      {genres.length > 0 && (
        <>
          <h3>By genre</h3>
          <ul className="chips">
            {genres.map(({ genre, count }) => (
              <li key={genre}>
                <Link href={`/horizon?${new URLSearchParams({ genre })}`}>{genre}<span className="sr-only">: </span><span className="count">{count}</span><span className="sr-only"> upcoming</span></Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
