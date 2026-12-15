'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { frontPage, type NewsItem } from '../lib/news';
import { daysUntil, releaseLabel, tileWhen } from '../lib/showcase';
import { shortWhere, titleOf, type UniverseItem } from '../lib/universe';
import { NewsGrid } from './NewsCard';
import { Poster } from './Poster';
import { useMine } from './useMine';
import { useViewer } from './useViewer';

/** "Today", "Tomorrow", "in 5 days": only when the release day is known, so an approximate window never gets one. */
function relativeDay(days: number | null): string | null {
  if (days === null || days < 0) return null;
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`;
}

/** One followed title: poster, title, what comes next and where, and the date at the source's precision on the right. */
export function NextRow({ item, zone, now, action }: { item: UniverseItem; zone: string; now: string; action?: ReactNode }) {
  const { anime, next, dateChanged } = item;
  const title = titleOf(anime);
  const soon = next ? relativeDay(daysUntil(next, now, zone)) : null;
  return (
    <li>
      <Link prefetch={false} href={`/anime/${anime.slug}`} className="preview-link">
        <Poster anime={anime} size="w154" title={title} />
        <span className="preview-text">
          <span className="preview-title">{title}</span>
          <span className="preview-meta">
            {next ? `${releaseLabel({ ...item, next })} · ${shortWhere(next)}` : 'Nothing new announced'}
          </span>
          {dateChanged && <span className="badge preview-badge">Date changed</span>}
        </span>
        {next && (
          <span className="preview-when">
            <span className="preview-date">{tileWhen(next, zone)}</span>
            {soon && <span className="preview-soon">{soon}</span>}
          </span>
        )}
      </Link>
      {action}
    </li>
  );
}

const HOME_NEXT = 6;

/** The home page's own corner for someone who follows titles: what is next for them, and any news about them. */
export function ForYou({ builtAt, news }: { builtAt: string; news: NewsItem[] }) {
  const view = useViewer(builtAt);
  const mine = useMine(view.now);
  if (!mine.ready || mine.ids.length === 0) return null;
  const next = mine.next().filter((i) => i.next).slice(0, HOME_NEXT);
  const stories = mine.news(news).slice(0, 3);
  if (next.length === 0 && stories.length === 0) return null;
  return (
    <section className="for-you" aria-labelledby="for-you-heading">
      <div className="section-head">
        <h2 id="for-you-heading">For you</h2>
        <Link className="section-more" href="/my-universe">My Universe</Link>
      </div>
      <p className="meta section-note">From the titles you follow.</p>
      {next.length > 0 && <ul className="preview-list for-you-next">{next.map((i) => <NextRow key={i.anime.id} item={i} zone={view.zone} now={view.now} />)}</ul>}
      {stories.length > 0 && <NewsGrid items={stories} zone={view.zone} />}
    </section>
  );
}

/** Upcoming titles like the visitor's own, each naming the one it resembles. Nothing until there is something to go on. */
export function PickedForYou({ builtAt, limit = 12 }: { builtAt: string; limit?: number }) {
  const view = useViewer(builtAt);
  const mine = useMine(view.now);
  const picks = mine.ready ? mine.picks(limit) : [];
  if (picks.length === 0) return null;
  return (
    <section className="rail-section" aria-labelledby="picks-heading">
      <div className="section-head">
        <h2 id="picks-heading">Picked for you</h2>
        <Link className="section-more" href="/horizon">All upcoming</Link>
      </div>
      <ul className="rail">
        {picks.map(({ item, because, shared }) => {
          const title = titleOf(item.anime);
          return (
            <li key={item.anime.id} className="tile">
              <Link prefetch={false} href={`/anime/${item.anime.slug}`} className="tile-link">
                <Poster anime={item.anime} size="w342" title={title} />
                <span className="tile-title">{title}</span>
              </Link>
              <p className="tile-when">{tileWhen(item.next, view.zone)}</p>
              <p className="pick-why">Like {because}</p>
              <p className="meta tile-meta">{shared.join(', ')}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The newest stories for everyone, on the home page. */
export function LatestNews({ builtAt, news }: { builtAt: string; news: NewsItem[] }) {
  const view = useViewer(builtAt);
  if (news.length === 0) return null;
  return (
    <section className="rail-section" aria-labelledby="latest-news-heading">
      <div className="section-head">
        <h2 id="latest-news-heading">Latest news</h2>
        <Link className="section-more" href="/news">All news</Link>
      </div>
      <NewsGrid items={frontPage(news, 6)} zone={view.zone} />
    </section>
  );
}
