import Link from 'next/link';
import type { ReactNode } from 'react';
import { STATUS, type NewsItem } from '../lib/news';
import { posterUrl } from '../lib/poster';

const day = (iso: string, timeZone: string) => new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric' }).format(new Date(iso));

/** A story's link: our own pages open here, a publication's article on its own site. */
function StoryLink({ item, children }: { item: NewsItem; children: ReactNode }) {
  return item.url.startsWith('/') ? <Link prefetch={false} href={item.url}>{children}</Link> : <a href={item.url} rel="noopener noreferrer">{children}</a>;
}

/**
 * One story: how sure it is, the headline, and who reports it when. The whole card opens the source. `lead` is the large
 * version; `mine` marks a story about a title the visitor follows.
 */
export function NewsCard({ item, zone, lead, mine }: { item: NewsItem; zone: string; lead?: boolean; mine?: boolean }) {
  return (
    <article className={['news-card', lead && 'news-lead', item.posterPath && 'news-has-art'].filter(Boolean).join(' ')}>
      {item.posterPath && (
        // eslint-disable-next-line @next/next/no-img-element -- TMDB art is hotlinked unchanged, never optimised (docs/DATA_SOURCES.md)
        <img className="news-art" src={posterUrl(item.posterPath, lead ? 'w342' : 'w154')} alt="" width={lead ? 342 : 154} height={lead ? 513 : 231} loading={lead ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" />
      )}
      <div className="news-body">
        <p className="news-tags">
          <span className={`news-status news-${item.status.toLowerCase()}`}>{STATUS[item.status]}</span>
          {mine && <span className="news-mine">You follow this</span>}
        </p>
        <h3><StoryLink item={item}>{item.title}</StoryLink></h3>
        {item.note && <p className="news-note">{item.note}</p>}
        <p className="meta news-source">{item.source} · <time dateTime={item.publishedAt}>{day(item.publishedAt, zone)}</time></p>
      </div>
    </article>
  );
}

export function NewsGrid({ items, zone, mine }: { items: NewsItem[]; zone: string; mine?: Set<string> }) {
  return <ul className="news-grid">{items.map((n) => <li key={n.id}><NewsCard item={n} zone={zone} mine={mine?.has(n.id)} /></li>)}</ul>;
}
