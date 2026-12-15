import Link from 'next/link';
import type { SimilarTitle } from '../lib/discovery';
import { Poster } from './Poster';

/** Anime related to the one on the page, each saying how the two are connected and on what evidence. */
export function SimilarAnime({ title, items }: { title: string; items: SimilarTitle[] }) {
  if (items.length === 0) return null;
  return (
    <section className="title-section similar" aria-labelledby="similar-heading">
      <h2 id="similar-heading">If you like {title}</h2>
      <ul className="poster-grid">
        {items.map((item) => (
          <li key={item.id} className="tile">
            <Link prefetch={false} href={`/anime/${item.id}`} className="tile-link">
              <Poster anime={{ id: item.id, slug: item.id, titles: { en: item.title }, ...(item.posterPath && { posterPath: item.posterPath }) }} size="w342" title={item.title} />
              <span className="tile-title">{item.title}</span>
            </Link>
            <p className="similar-label">{item.label}</p>
            <p className="meta tile-meta similar-why">{item.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
