'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { horizonGroups } from '../lib/horizon';
import { anticipated, genreCounts, heroSlides, manhwaAdaptations, releaseType, upcomingHighlights, type Highlight, type ReleaseType } from '../lib/showcase';
import type { Seed } from '../lib/types';
import { Rail } from './Rail';
import { useSeed } from './SeedProvider';
import { useViewer } from './useViewer';

const RAIL_SIZE = 12;
const GENRE_PREVIEW = 16; // about as tall as the season list; the rest behind a button
// True only once the page runs in a browser, so the genre list is never shortened in HTML that may not get JavaScript.
const noSubscription = () => () => {};
const useHydrated = () => useSyncExternalStore(noSubscription, () => true, () => false);

// Ranked premieres, minus the titles in the hero slideshow. Shared by both home-page halves so they never repeat a title.
function lists(seed: Seed, now: string, trending: string[]) {
  const inHero = new Set(heroSlides(seed, now, trending).map((h) => h.anime.id));
  const ranked = anticipated(upcomingHighlights(seed, now)).filter((h) => !inHero.has(h.anime.id));
  const top = ranked.slice(0, RAIL_SIZE);
  const shown = new Set(top.map((h) => h.anime.id));
  const ofType = (type: ReleaseType): Highlight[] => ranked.filter((h) => !shown.has(h.anime.id) && releaseType(h) === type).slice(0, RAIL_SIZE);
  return { top, seasons: ofType('NEW_SEASON'), movies: ofType('MOVIE'), series: ofType('NEW_SERIES') };
}

// `trending` matches the home-page hero, so the rail skips the same titles; pages without a hero can leave it out.
export function AnticipatedRail({ builtAt, trending = [] }: { builtAt: string; trending?: string[] }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { top } = lists(seed, view.now, trending);
  // How it is ranked is explained on the About page (#ranking), not over the posters.
  return <Rail id="anticipated-heading" title="Most anticipated" items={top} zone={view.zone} more={{ href: '/horizon', label: 'All upcoming' }} />;
}

/** Upcoming adaptations of Korean comics, every one of them: titles may also be in the rows above. Hidden when there are none. */
export function ManhwaRail({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const items = manhwaAdaptations(upcomingHighlights(seed, view.now)).slice(0, RAIL_SIZE);
  return <Rail id="manhwa-heading" title="From manhwa" items={items} zone={view.zone} />;
}

export function MoreRails({ builtAt, trending }: { builtAt: string; trending: string[] }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { seasons, movies, series } = lists(seed, view.now, trending);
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
  const genres = genreCounts(items); // every genre with at least one upcoming title, and only those
  const [allGenres, setAllGenres] = useState(false);
  const collapsed = useHydrated() && !allGenres && genres.length > GENRE_PREVIEW + 2;
  if (groups.length === 0) return null;
  return (
    <section className="explore" aria-labelledby="explore-heading">
      <h2 id="explore-heading">Explore what’s coming</h2>
      <h3>By season</h3>
      <ul className="explore-list">
        {groups.map((g) => (
          <li key={g.bucket}>
            <Link href={`/horizon?season=${g.bucket}`}>{g.heading}</Link>
            <span className="count"><span className="sr-only">Titles: </span>{g.items.length}</span>
          </li>
        ))}
      </ul>
      {genres.length > 0 && (
        <>
          <h3>By genre</h3>
          <ul className="chips" id="explore-genres">
            {(collapsed ? genres.slice(0, GENRE_PREVIEW) : genres).map(({ genre, count }) => (
              <li key={genre}>
                <Link href={`/horizon?${new URLSearchParams({ genre })}`}>{genre}<span className="sr-only">: </span><span className="count">{count}</span><span className="sr-only"> upcoming</span></Link>
              </li>
            ))}
            {collapsed && (
              <li>
                <button type="button" className="chip-more" aria-controls="explore-genres" aria-expanded="false" onClick={() => setAllGenres(true)}>
                  +{genres.length - GENRE_PREVIEW} more genres
                </button>
              </li>
            )}
          </ul>
        </>
      )}
    </section>
  );
}
