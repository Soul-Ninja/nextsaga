'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { countdown } from '../lib/countdown';
import { daysUntil, pickFeatured, releaseType, RELEASE_TYPE_LABEL } from '../lib/showcase';
import type { ReleaseEvent } from '../lib/types';
import { titleOf, whenLabel, whereLabel } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { Sources } from './Sources';
import { useViewer } from './useViewer';

const pad = (n: number) => String(n).padStart(2, '0');
// "Season 3 premiere" rather than "New season · Season 3 · Episode 1".
const premiereLabel = (type: ReturnType<typeof releaseType>, e: ReleaseEvent) => {
  if (type === 'NEW_SEASON') return `Season ${e.season} premiere`;
  if (type === 'NEW_SERIES') return 'Series premiere';
  if (type === 'MOVIE') return RELEASE_TYPE_LABEL.MOVIE;
  return [e.season !== undefined && `Season ${e.season}`, e.episode !== undefined && `Episode ${e.episode}`].filter(Boolean).join(' · ');
};
const zoneName = (zone: string) => zone.split('/').pop()!.replace(/_/g, ' ');

/** A live clock only for an exact, announced time; it ticks once a second while the page is open. */
function useTick(enabled: boolean): string | null {
  const [tick, setTick] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setTick(new Date().toISOString()), 1000);
    return () => clearInterval(timer);
  }, [enabled]);
  return tick;
}

function Unit({ n, unit }: { n: string; unit: string }) {
  return <span className="cd-unit"><span className="cd-n">{n}</span>{unit}</span>;
}

/**
 * How long until the release, at exactly the precision the source supports: a running clock for an announced time,
 * a day count for a date, the window itself for a month/season/year, and no number at all for TBA.
 */
function Countdown({ event, now, zone, local }: { event: ReleaseEvent; now: string | null; zone: string; local: boolean }) {
  const w = event.window;
  if (w.precision === 'EXACT' && !event.expectedTime) {
    if (!now) return <p className="cd cd-pending">{whenLabel(event, zone)}</p>; // browser clock not known yet
    const left = countdown(w.instantUtc, now);
    if (!left) return <p className="meta">The scheduled time has passed. Check the sources for where it can be watched.</p>;
    return (
      <p className="cd" role="timer">
        <span className="cd-label">Starts in </span>
        {left.days > 0 && <><Unit n={String(left.days)} unit="d" />{' '}</>}
        <Unit n={pad(left.hours)} unit="h" />{' '}<Unit n={pad(left.minutes)} unit="m" />{' '}<Unit n={pad(left.seconds)} unit="s" />
      </p>
    );
  }
  const days = now ? daysUntil(event, now, zone) : null;
  if (days !== null && days >= 0) {
    const dayZone = w.precision === 'DAY' && w.timezone ? `the ${zoneName(w.timezone)} calendar` : local ? 'your calendar' : 'the Tokyo calendar';
    return (
      <p className="cd">
        {days === 0 ? <span className="cd-n">Today</span> : <><span className="cd-n">{days}</span> {days === 1 ? 'day' : 'days'} to go</>}
        <span className="cd-note">Counted on {dayZone}.{event.expectedTime ? ' The time is expected from the weekly broadcast slot.' : ''}</span>
      </p>
    );
  }
  if (w.precision === 'TBA') return <p className="cd"><span className="cd-n cd-word">Date not announced</span></p>;
  return (
    <p className="cd">
      <span className="cd-n cd-word">{whenLabel(event, zone)}</span>
      <span className="cd-note">Release window only, no exact date yet</span>
    </p>
  );
}

/** The home-page hero: an editor’s pick, or else the most popular upcoming premiere on TMDB. */
export function Apex({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const featured = pickFeatured(seed, view.now);
  const exact = featured?.item.next.window.precision === 'EXACT' && !featured.item.next.expectedTime;
  const tick = useTick(exact);
  if (!featured) return null;

  const { anime, next } = featured.item;
  const title = titleOf(anime);
  const type = releaseType(featured.item);
  const now = tick ?? (view.local ? view.now : exact ? null : view.now); // an exact clock waits for the browser's time
  const facts = [premiereLabel(type, next), whereLabel(next)].filter(Boolean).join(' · ');

  return (
    <section className="hero" aria-labelledby="apex-heading">
      <div className="hero-art"><Poster anime={anime} size="w780" title={title} eager /></div>
      <div className="hero-copy">
        <h2 id="apex-heading" className="hero-title"><Link href={`/anime/${anime.slug}`}>{title}</Link></h2>
        <p className="hero-facts">{facts}</p>
        <Countdown event={next} now={now} zone={view.zone} local={view.local} />
        <p className="hero-when">
          {whenLabel(next, view.zone)}
          {!view.local && next.window.precision === 'EXACT' && ' (Japan time)'}
        </p>
        {anime.overview && <p className="hero-overview">{anime.overview}</p>}
        <div className="hero-actions">
          <FollowButton animeId={anime.id} title={title} primary />
          <Link className="btn" href={`/anime/${anime.slug}`}>Release details</Link>
        </div>
        <p className="meta hero-why">
          {featured.reason === 'EDITORIAL' ? 'Editor’s pick.' : 'The most popular upcoming premiere on TMDB right now.'}
        </p>
        <Sources event={next} zone={view.zone} />
      </div>
    </section>
  );
}
