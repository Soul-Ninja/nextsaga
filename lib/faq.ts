import type { Anime, ReleaseEvent } from './types';
import { dateMoved, whenLabel, windowLabel } from './universe';

export interface FaqInput {
  anime: Anime;
  title: string;
  next?: ReleaseEvent; // the soonest upcoming release, if any is listed
  zone: string;
}

export interface FaqItem { q: string; a: string }

const ONLY = { MONTH: 'the month', SEASON: 'the season', YEAR: 'the year' } as const;
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

/** "as a TV broadcast in Japan on TV Tokyo": where a release happens, never more than its region and platform. */
function whereClause(e: ReleaseEvent): string {
  const country = e.region ? regionNames.of(e.region) ?? e.region : 'a region not yet known';
  switch (e.kind) {
    case 'TV_BROADCAST': return `as a TV broadcast in ${country}${e.platform ? ` on ${e.platform}` : ''}`;
    case 'THEATRICAL_RELEASE': return `in cinemas in ${country}`;
    case 'STREAMING_RELEASE': return `streaming on ${e.platform ?? 'a service not yet confirmed'} in ${country}`;
    default: return `as an announcement for ${country}`;
  }
}

/** What a release is, in words: "Season 2", "Golden Land Arc", "Episode 5", "The film", or the title. */
function what(e: ReleaseEvent, anime: Anime, title: string): string {
  if (e.episode !== undefined && e.episode > 1) return `Episode ${e.episode}`;
  if (e.seasonName) return e.seasonName;
  if (e.season !== undefined && e.season > 1) return `Season ${e.season}`;
  return anime.format === 'MOVIE' || e.kind === 'THEATRICAL_RELEASE' ? 'The film' : title;
}

/** "is listed for", "is expected in"... with the date at exactly the precision the source gave, never more. */
function whenSentence(e: ReleaseEvent, subject: string, zone: string): string {
  const w = e.window;
  const where = whereClause(e);
  switch (w.precision) {
    case 'EXACT': return `${subject} is scheduled for ${whenLabel(e, zone)}, ${where}.${e.expectedTime ? ' The time follows the show’s weekly slot and has not been confirmed for this episode.' : ''}`;
    case 'DAY': return `${subject} is listed for ${windowLabel(w, zone)}, ${where}.`;
    case 'MONTH': case 'SEASON': case 'YEAR':
      return `${subject} is announced for ${windowLabel(w, zone)}, ${where}. Only ${ONLY[w.precision]} has been announced so far, not the exact day.`;
    case 'TBA': return `${subject} has been announced, but no release date has been given yet.`;
  }
}

/**
 * The two release questions fans ask most, answered only from listed releases: no dates finer than the source, and no
 * "yes" to a new season unless a release for one is listed. Facts already on the page (studio, episodes) are not repeated.
 */
export function titleFaq({ anime, title, next, zone }: FaqInput): FaqItem[] {
  const items: FaqItem[] = [];
  const isFilm = anime.format === 'MOVIE';

  if (next) {
    const weekly = next.episode !== undefined && next.episode > 1;
    const moved = dateMoved(next) && next.history?.length ? ` The date has changed before; it was previously ${windowLabel(next.history[next.history.length - 1]!.previous, zone)}.` : '';
    items.push({
      q: weekly ? `When does the next episode of ${title} air?` : `When does ${title} come out?`,
      a: whenSentence(next, what(next, anime, title), zone) + moved,
    });
  } else {
    items.push({
      q: `When does ${title} come out?`,
      a: `No upcoming release is listed for ${title} right now. If one is announced, it appears on this page, and in My Universe if you follow the title.`,
    });
  }

  if (!isFilm) {
    const announced = next && !(next.episode !== undefined && next.episode > 1) && (next.seasonName || (next.season !== undefined && next.season > 1));
    items.push({
      q: `Will there be another season of ${title}?`,
      a: announced
        ? `Yes. ${what(next!, anime, title)} has been announced${next!.window.precision === 'TBA' ? ', without a date yet' : ` for ${windowLabel(next!.window, zone)}`}.`
        : `No new season has been announced yet. Follow ${title} and any announcement shows up in My Universe.`,
    });
  }

  return items;
}
