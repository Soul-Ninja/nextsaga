'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Trailer } from '../lib/extras';
import { backdropUrl } from '../lib/poster';

const EVENT = 'nextsaga:trailer';
const watchUrl = (key: string) => `https://www.youtube.com/watch?v=${key}`;

/** Plays a trailer in the page's player from anywhere on the page (the hero button, a season row). */
export const playTrailer = (youtubeKey: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: youtubeKey }));

/**
 * A link that plays a trailer in the page's player; without JavaScript it simply opens the video on YouTube.
 * Ctrl/Cmd/middle clicks keep their usual "open in a new tab" behaviour.
 */
export function TrailerLink({ youtubeKey, className, children }: { youtubeKey: string; className?: string; children: ReactNode }) {
  return (
    <a className={className} href={watchUrl(youtubeKey)} target="_blank" rel="noopener noreferrer"
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        playTrailer(youtubeKey);
      }}>
      {children}
    </a>
  );
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
);

/**
 * Click-to-play trailers (owner decision 2026-12-12). Until someone presses play nothing from YouTube loads: the
 * frame shows TMDB's banner art, never YouTube's thumbnail (that request alone would reach Google). Pressing play swaps
 * in YouTube's privacy-enhanced player (youtube-nocookie.com), and from then on YouTube's own privacy policy applies,
 * as the note under the player and the privacy page say.
 */
export function TrailerPlayer({ trailers, title, backdropPath }: { trailers: Trailer[]; title: string; backdropPath?: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const onPlay = (event: Event) => {
      const i = trailers.findIndex((t) => t.youtubeKey === (event as CustomEvent<string>).detail);
      if (i < 0) return;
      setIndex(i);
      setPlaying(true);
      section.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      section.current?.focus({ preventScroll: true });
    };
    window.addEventListener(EVENT, onPlay);
    return () => window.removeEventListener(EVENT, onPlay);
  }, [trailers]);

  const current = trailers[index];
  if (!current) return null;
  const choose = (i: number) => { setIndex(i); setPlaying(true); };

  return (
    <section ref={section} id="trailers" aria-labelledby="trailers-heading" className="title-section trailers" tabIndex={-1}>
      <h2 id="trailers-heading">{trailers.length > 1 ? 'Trailers' : 'Trailer'}</h2>
      <div className="trailer-frame">
        {playing ? (
          <iframe key={current.youtubeKey}
            src={`https://www.youtube-nocookie.com/embed/${current.youtubeKey}?autoplay=1&rel=0&playsinline=1`}
            title={`${current.name}: ${title}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <a className="trailer-start" href={watchUrl(current.youtubeKey)} target="_blank" rel="noopener noreferrer"
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              setPlaying(true);
            }}>
            {backdropPath && (
              // eslint-disable-next-line @next/next/no-img-element -- TMDB art is hotlinked unchanged, never optimised (docs/DATA_SOURCES.md)
              <img src={backdropUrl(backdropPath, 'w780')} srcSet={`${backdropUrl(backdropPath, 'w780')} 780w, ${backdropUrl(backdropPath, 'w1280')} 1280w`}
                sizes="(max-width: 48rem) 100vw, 48rem" alt="" width={1280} height={720} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            )}
            <span className="trailer-play"><PlayIcon /></span>
            <span className="trailer-name">Play {current.name}<span className="sr-only"> for {title}</span></span>
          </a>
        )}
      </div>
      {trailers.length > 1 && (
        <ul className="trailer-list" aria-label="Choose a trailer">
          {trailers.map((t, i) => (
            <li key={t.youtubeKey}>
              <button type="button" aria-pressed={i === index} onClick={() => choose(i)}>{t.name}</button>
            </li>
          ))}
        </ul>
      )}
      <p className="trailer-note">Plays in YouTube’s player. Nothing from YouTube loads until you press play; after that, YouTube’s privacy policy applies.</p>
    </section>
  );
}
