import type { Anime } from '../lib/types';
import { posterUrl } from '../lib/poster';

/**
 * Poster art straight from TMDB's image server. A plain <img>, not next/image: the optimizer would download and
 * resize the art on our server, which the TMDB image approval does not cover. Decorative (alt=""): the title is
 * always printed beside it. Titles without art get a neutral tile so rows stay aligned.
 */
export function Poster({ anime, size, title }: { anime: Anime; size: 'w154' | 'w342'; title: string }) {
  if (!anime.posterPath) return <div className="poster poster-empty" aria-hidden="true">{title.trim().charAt(0)}</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img className="poster" src={posterUrl(anime.posterPath, size)} alt="" width={size === 'w154' ? 154 : 342}
      height={size === 'w154' ? 231 : 513} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
  );
}
