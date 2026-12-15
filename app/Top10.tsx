'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import type { TrendingTitle } from '../lib/extras';
import { Poster } from './Poster';

type Period = 'week' | 'all';
const LABEL: Record<Period, string> = { week: 'This week', all: 'All time' };
const SIZE = 10;
const PHONE_PREVIEW = 7; // phones show seven, then a button for the rest (CSS decides when this applies)
// True only once the page runs in a browser, so the list is never shortened in HTML that may not get JavaScript.
const noSubscription = () => () => {};
const useHydrated = () => useSyncExternalStore(noSubscription, () => true, () => false);

/**
 * Ten anime fans care about, airing or not: a different question from "Most anticipated" (upcoming premieres only).
 * "This week" is TMDB's weekly trending list; "All time" is the anime series with the most ratings on TMDB. Both are TMDB's
 * own data, filtered to anime; no ranking is made up here. Without JavaScript the weekly list shows.
 */
export function Top10({ week, allTime }: { week: TrendingTitle[]; allTime: TrendingTitle[] }) {
  const [period, setPeriod] = useState<Period>('week');
  const [expanded, setExpanded] = useState(false);
  const collapsible = useHydrated() && !expanded;
  const lists: Record<Period, TrendingTitle[]> = { week: week.slice(0, SIZE), all: allTime.slice(0, SIZE) };
  const periods = (['week', 'all'] as const).filter((p) => lists[p].length > 0);
  const shown = lists[period].length > 0 ? period : periods[0];
  if (!shown) return null;

  return (
    <section className="top10" aria-labelledby="top10-heading" id="trending">
      <div className="top10-head">
        <h2 id="top10-heading">Top 10 anime</h2>
        {periods.length > 1 && (
          <div className="segmented" role="group" aria-label="Ranking">
            {periods.map((p) => (
              <button key={p} type="button" aria-pressed={p === shown} onClick={() => setPeriod(p)}>{LABEL[p]}</button>
            ))}
          </div>
        )}
      </div>
      <ol id="top10-list" className={collapsible ? 'top10-list top10-collapsible' : 'top10-list'} aria-label={shown === 'week' ? 'Top 10 trending anime this week' : 'Top 10 anime of all time, by ratings on TMDB'}>
        {lists[shown].map((t) => (
          <li key={t.id} className={t.rank <= 3 ? 'top10-item top10-lead' : 'top10-item'}>
            <Link prefetch={false} href={`/anime/${t.id}`} className="top10-link">
              <span className="top10-rank" aria-hidden="true">{String(t.rank).padStart(2, '0')}</span>
              <Poster anime={{ id: t.id, slug: t.id, titles: { en: t.title }, ...(t.posterPath && { posterPath: t.posterPath }) }} size="w154" title={t.title} />
              <span className="top10-text">
                <span className="top10-title">{t.title}</span>
                <span className="top10-meta">{t.format === 'MOVIE' ? 'Movie' : 'TV series'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {collapsible && lists[shown].length > PHONE_PREVIEW && (
        <button type="button" className="top10-rest" aria-controls="top10-list" aria-expanded="false" onClick={() => setExpanded(true)}>
          Show remaining rankings
        </button>
      )}
      <p className="top10-note"><Link href="/about#ranking">How this is ranked</Link></p>
    </section>
  );
}
