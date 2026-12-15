'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isPosterPath, posterUrl } from '../lib/poster';
import { daysUntil, heroSlides, pinnedHighlight, releaseLabel } from '../lib/showcase';
import { titleOf, whereLabel } from '../lib/universe';
import { FeaturedCountdown } from './Countdown';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { useHeroPin } from './useHeroPin';
import { useMine } from './useMine';
import { useViewer } from './useViewer';

const ROTATE_MS = 20_000; // slow on purpose: the hero changes rarely enough to read, and pinning stops it


// The server and the first render assume reduced motion, so nothing rotates before the browser has said otherwise.
const REDUCE = '(prefers-reduced-motion: reduce)';
const subscribeReduce = (onChange: () => void) => {
  const query = window.matchMedia(REDUCE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const useReducedMotion = () => useSyncExternalStore(subscribeReduce, () => window.matchMedia(REDUCE).matches, () => true);

function Icon({ name }: { name: 'prev' | 'next' | 'pin' }) {
  const paths = {
    prev: <path d="m15 5-7 7 7 7" />,
    next: <path d="m9 5 7 7-7 7" />,
    pin: <><path d="M8.5 3h7M10 3v6l-3.5 4.5h11L14 9V3M12 13.5V21" /></>,
  };
  return <svg className="icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

/**
 * The home-page hero: art, title, what kind of release it is, the countdown, the synopsis and the actions.
 * It shows the top upcoming premieres in turn (heroSlides), one every few seconds, unless the visitor prefers reduced
 * motion or is pointing at or focused inside it. A visitor can pin any title with an upcoming release to
 * stay here instead (kept in this browser only), and go back to the slideshow at any time.
 */
export function Apex({ builtAt, trending }: { builtAt: string; trending: string[] }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { pin, ready, setPin } = useHeroPin();
  const mine = useMine(view.now);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [moved, setMoved] = useState(false); // only animate slides the visitor (or the timer) moved to, not the first one
  const [status, setStatus] = useState(''); // what a screen reader hears after a manual move
  const hero = useRef<HTMLElement>(null);
  // Pinning swaps the button that was pressed for another; keep keyboard focus on the control that replaces it.
  const pinTo = (animeId: string | null, focus: string) => {
    setPin(animeId);
    requestAnimationFrame(() => hero.current?.querySelector<HTMLElement>(focus)?.focus());
  };

  // A followed title with a release in the next two weeks opens the slideshow; the rest stays what everyone sees.
  const soon = mine.ready ? mine.next().find((i) => i.next && (daysUntil(i.next, view.now, view.zone) ?? 99) <= 14) : undefined;
  const own = soon && pinnedHighlight(seed, view.now, soon.anime.id);
  const general = heroSlides(seed, view.now, trending);
  const slides = own ? [own, ...general.filter((h) => h.anime.id !== own.anime.id)].slice(0, Math.max(general.length, 1)) : general;
  const pinned = pin ? pinnedHighlight(seed, view.now, pin) : null;
  const pinGone = pin !== null && !pinned; // the pinned title has nothing upcoming any more
  const count = pinned ? 1 : slides.length;
  const i = count > 0 ? index % count : 0;
  const rotating = !pin && count > 1 && !reduced;

  useEffect(() => {
    if (!rotating || hovered || focused) return;
    const timer = setTimeout(() => { setMoved(true); setIndex((n) => (n + 1) % count); }, ROTATE_MS);
    return () => clearTimeout(timer);
  }, [rotating, hovered, focused, i, count]);

  // Fetch the next slide's poster ahead of time, so the art is there when the slide changes.
  const upcomingPoster = count > 1 && !pinned ? slides[(i + 1) % count]?.anime.posterPath : undefined;
  useEffect(() => {
    if (isPosterPath(upcomingPoster)) new Image().src = posterUrl(upcomingPoster, 'w780');
  }, [upcomingPoster]);

  const item = pinned ?? slides[i];
  if (!item) return null;

  const { anime, next } = item;
  const title = titleOf(anime);
  const facts = [item === own && 'You follow this', releaseLabel(item), whereLabel(next)].filter(Boolean).join(' · ');
  const go = (to: number) => {
    const n = (to + count) % count;
    setMoved(true);
    setIndex(n);
    setStatus(`${n + 1} of ${count}: ${titleOf(slides[n]!.anime)}`);
  };
  const enter = moved ? 'hero-enter' : undefined;

  return (
    <section
      ref={hero} className="hero" aria-roledescription="carousel" aria-label={pinned ? 'Your pinned title' : 'Featured upcoming releases'}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    >
      {/* The slide's own poster, blurred into the background; the same w780 file as the art, so no extra download. */}
      {isPosterPath(anime.posterPath) && (
        <div
          key={`bg-${anime.id}`} className={['hero-backdrop', moved && 'hero-backdrop-enter'].filter(Boolean).join(' ')} aria-hidden="true"
          style={{ backgroundImage: `url(${posterUrl(anime.posterPath, 'w780')})` }}
        />
      )}
      <div key={`art-${anime.id}`} className={['hero-art', enter].filter(Boolean).join(' ')}><Poster anime={anime} size="w780" title={title} eager /></div>
      <div
        key={`copy-${anime.id}`} className={['hero-copy', enter].filter(Boolean).join(' ')}
        role="group" aria-roledescription="slide" aria-label={pinned ? 'Pinned by you' : `${i + 1} of ${count}`}
      >
        <h2 className="hero-title"><Link prefetch={false} href={`/anime/${anime.slug}`}>{title}</Link></h2>
        <p className="hero-facts">{facts}</p>
        <FeaturedCountdown event={next} zone={view.zone} local={view.local} now={view.now} />
        {anime.overview && <p className="hero-overview">{anime.overview}</p>}
        <div className="hero-actions">
          <FollowButton animeId={anime.id} title={title} primary />
          <Link prefetch={false} className="btn" href={`/anime/${anime.slug}`}>Release details</Link>
          {!pinned && (
            <button
              type="button" className="btn hero-pin" disabled={!ready} title="Pin to the home page"
              aria-label={`Pin ${title} to the home page`} onClick={() => pinTo(anime.id, '.hero-controls .btn')}
            >
              <Icon name="pin" />
            </button>
          )}
        </div>
      </div>

      <div className="hero-controls">
        {pinned || pinGone ? (
          <>
            <p className="hero-pin-note">
              <Icon name="pin" />
              {pinned ? 'Pinned by you' : 'The title you pinned has no upcoming release listed.'}
            </p>
            <button type="button" className="btn" onClick={() => { setIndex(0); pinTo(null, '.hero-pin'); }}>Back to the slideshow</button>
          </>
        ) : (
          count > 1 && (
              <div className="hero-nav">
                <button type="button" className="hero-arrow" aria-label="Previous title" onClick={() => go(i - 1)}><Icon name="prev" /></button>
                <ul className="hero-dots">
                  {slides.map((s, n) => (
                    <li key={s.anime.id}>
                      <button type="button" aria-label={`Show ${n + 1} of ${count}: ${titleOf(s.anime)}`} aria-current={n === i ? 'true' : undefined} onClick={() => go(n)} />
                    </li>
                  ))}
                </ul>
                <button type="button" className="hero-arrow" aria-label="Next title" onClick={() => go(i + 1)}><Icon name="next" /></button>
              </div>
          )
        )}
        <p className="sr-only" aria-live="polite">{status}</p>
      </div>
    </section>
  );
}
