import Link from 'next/link';
import type { LinkedTitle } from '../lib/extras';
import { Poster } from './Poster';

/**
 * A scrolling row of poster tiles for titles that may sit outside the upcoming schedule: Trending on the home page,
 * "More like this" on title pages. Each tile opens the title page, where Follow and the release facts live.
 */
export function TitleRail({ id, title, items, ranked, more }: {
  id: string; title: string; items: Array<LinkedTitle & { rank?: number }>; ranked?: boolean; more?: { href: string; label: string };
}) {
  if (items.length === 0) return null;
  return (
    <section className="rail-section" aria-labelledby={id} id={id.replace(/-heading$/, '')}>
      <div className="section-head">
        <h2 id={id}>{title}</h2>
        {more && <Link className="section-more" href={more.href}>{more.label}</Link>}
      </div>
      <ul className="rail">
        {items.map((item) => (
          <li key={item.id} className="tile">
            <Link href={`/anime/${item.id}`} className="tile-link">
              <Poster anime={{ id: item.id, slug: item.id, titles: { en: item.title }, ...(item.posterPath && { posterPath: item.posterPath }) }} size="w342" title={item.title} />
              <span className="tile-title">
                {ranked && item.rank !== undefined && <span className="tile-rank">{item.rank}<span className="sr-only">.</span></span>}
                {item.title}
              </span>
            </Link>
            <p className="meta tile-meta">{item.format === 'MOVIE' ? 'Movie' : 'TV series'}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
