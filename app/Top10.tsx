'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { TrendingTitle } from '../lib/extras';
import { Poster } from './Poster';

type Period = 'week' | 'day';
const LABEL: Record<Period, string> = { week: 'This week', day: 'Today' };
const SIZE = 10;

/**
 * The ten most-trending anime on TMDB right now, airing or not: a different question from "Most anticipated" (which
 * is upcoming premieres only). Week and day are TMDB's own lists, filtered to anime; no ranking is made up here.
 * Without JavaScript the weekly list shows and the switch is inert.
 */
export function Top10({ week, day }: { week: TrendingTitle[]; day: TrendingTitle[] }) {
  const [period, setPeriod] = useState<Period>('week');
  const lists: Record<Period, TrendingTitle[]> = { week: week.slice(0, SIZE), day: day.slice(0, SIZE) };
  const periods = (['week', 'day'] as const).filter((p) => lists[p].length > 0);
  const shown = lists[period].length > 0 ? period : periods[0];
  if (!shown) return null;

  return (
    <section className="top10" aria-labelledby="top10-heading" id="trending">
      <div className="top10-head">
        <h2 id="top10-heading">Top 10 trending</h2>
        {periods.length > 1 && (
          <div className="segmented" role="group" aria-label="Trending period">
            {periods.map((p) => (
              <button key={p} type="button" aria-pressed={p === shown} onClick={() => setPeriod(p)}>{LABEL[p]}</button>
            ))}
          </div>
        )}
      </div>
      <ol className="top10-list" aria-label={`Top 10 trending anime, ${LABEL[shown].toLowerCase()}`}>
        {lists[shown].map((t) => (
          <li key={t.id} className={t.rank <= 3 ? 'top10-item top10-lead' : 'top10-item'}>
            <Link href={`/anime/${t.id}`} className="top10-link">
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
      <p className="top10-note"><Link href="/about#ranking">How this is ranked</Link></p>
    </section>
  );
}
