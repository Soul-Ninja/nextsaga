import type { Anime } from '../lib/types';
import { posterUrl, type PosterSize } from '../lib/poster';

const WIDTH: Record<PosterSize, number> = { w154: 154, w342: 342, w780: 780 };

/**
 * Poster art straight from TMDB's image server. A plain <img>, not next/image: the optimizer would download and
 * resize the art on our server, which the TMDB image approval does not cover. Decorative (alt=""): the title is
 * always printed beside it. Titles without art get a neutral tile so rows stay aligned.
 * `eager` is for the one above-the-fold hero image, so it is not lazy-loaded.
 */
export function Poster({ anime, size, title, eager }: { anime: Anime; size: PosterSize; title: string; eager?: boolean }) {
  if (!anime.posterPath) return <div className="poster poster-empty" aria-hidden="true">{title.trim().charAt(0)}</div>;
  const width = WIDTH[size];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img className="poster" src={posterUrl(anime.posterPath, size)} alt="" width={width} height={Math.round(width * 1.5)}
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" referrerPolicy="no-referrer" />
  );
}
