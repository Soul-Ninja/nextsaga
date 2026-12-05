'use client';

import Link from 'next/link';
import { pickFeatured, releaseType, RELEASE_TYPE_LABEL } from '../lib/showcase';
import type { ReleaseEvent } from '../lib/types';
import { titleOf, whereLabel } from '../lib/universe';
import { FeaturedCountdown } from './Countdown';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { useViewer } from './useViewer';

// "Season 3 premiere" rather than "New season · Season 3 · Episode 1".
const premiereLabel = (type: ReturnType<typeof releaseType>, e: ReleaseEvent) => {
  if (type === 'NEW_SEASON') return `Season ${e.season} premiere`;
  if (type === 'NEW_SERIES') return 'Series premiere';
  if (type === 'MOVIE') return RELEASE_TYPE_LABEL.MOVIE;
  return [e.season !== undefined && `Season ${e.season}`, e.episode !== undefined && `Episode ${e.episode}`].filter(Boolean).join(' · ');
};

/**
 * The home-page hero: art, title, what kind of release it is, the countdown, the synopsis and the two actions.
 * Why it was picked and where the date comes from live on the title page and the About page, not here.
 */
export function Apex({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const featured = pickFeatured(seed, view.now);
  if (!featured) return null;

  const { anime, next } = featured.item;
  const title = titleOf(anime);
  const facts = [premiereLabel(releaseType(featured.item), next), whereLabel(next)].filter(Boolean).join(' · ');

  return (
    <section className="hero" aria-labelledby="apex-heading">
      <div className="hero-art"><Poster anime={anime} size="w780" title={title} eager /></div>
      <div className="hero-copy">
        <h2 id="apex-heading" className="hero-title"><Link href={`/anime/${anime.slug}`}>{title}</Link></h2>
        <p className="hero-facts">{facts}</p>
        <FeaturedCountdown event={next} zone={view.zone} local={view.local} now={view.now} />
        {anime.overview && <p className="hero-overview">{anime.overview}</p>}
        <div className="hero-actions">
          <FollowButton animeId={anime.id} title={title} primary />
          <Link className="btn" href={`/anime/${anime.slug}`}>Release details</Link>
        </div>
      </div>
    </section>
  );
}
