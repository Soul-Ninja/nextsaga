import type { Anime, ReleaseEvent } from './types';
import { dateMoved, whenLabel, windowLabel } from './universe';

/** A season as the FAQ needs it: its name and episode count when known. */
export interface FaqSeason { name: string; episodes?: number }

export interface FaqInput {
  anime: Anime;
  title: string;
  next?: ReleaseEvent; // the soonest upcoming release, if any is listed
  seasons: FaqSeason[];
  directors: string[];
  zone: string;
  watch?: { country: string; services: string[] }; // JustWatch's streaming services for the visitor's country, via TMDB
}

export interface FaqItem { q: string; a: string }

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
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
 * Questions fans ask about a title, answered only from data the page already holds. A question whose answer is not
 * known is left out, and nothing is ever guessed: streaming services only as JustWatch lists them for the visitor's
 * country, no dates finer than the source, no
 * "yes" to a new season unless a release for one is listed.
 */
export function titleFaq({ anime, title, next, seasons, directors, zone, watch }: FaqInput): FaqItem[] {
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

  items.push({
    q: `Where can I watch ${title}?`,
    a: [
      watch && watch.services.length > 0 && `In ${watch.country}, JustWatch lists ${title} for streaming on ${list(watch.services)}.`,
      watch && watch.services.length === 0 && `JustWatch lists no streaming service for ${title} in ${watch.country} yet.`,
      !watch && 'Choose your country under “Where to watch” to see the streaming services JustWatch lists there.',
      next && `The next release is listed ${whereClause(next)}.`,
      'A broadcast in Japan doesn’t mean it can be watched everywhere.',
    ].filter(Boolean).join(' '),
  });

  if (!isFilm) {
    const announced = next && !(next.episode !== undefined && next.episode > 1) && (next.seasonName || (next.season !== undefined && next.season > 1));
    items.push({
      q: `Will there be another season of ${title}?`,
      a: announced
        ? `Yes. ${what(next!, anime, title)} has been announced${next!.window.precision === 'TBA' ? ', without a date yet' : ` for ${windowLabel(next!.window, zone)}`}.`
        : `No new season has been announced yet. Follow ${title} and any announcement shows up in My Universe.`,
    });
  }

  const counted = seasons.filter((s): s is Required<FaqSeason> => (s.episodes ?? 0) > 0);
  if (counted.length === 1) {
    items.push({ q: `How many episodes does ${title} have?`, a: `${counted[0]!.name} has ${counted[0]!.episodes} episodes.` });
  } else if (counted.length > 1) {
    const total = counted.reduce((n, s) => n + s.episodes, 0);
    const shown = counted.slice(0, 6).map((s) => `${s.name} (${s.episodes})`);
    items.push({
      q: `How many episodes does ${title} have?`,
      a: `${total} episodes across ${counted.length} seasons and parts: ${list(shown)}${counted.length > 6 ? ' and more' : ''}.`,
    });
  }

  const studios = anime.studios ?? [];
  if (studios.length > 0 || directors.length > 0) {
    items.push({
      q: `Who makes ${title}?`,
      a: [studios.length > 0 && `${title} is made by ${list(studios)}.`, directors.length > 0 && `Directed by ${list(directors)}.`].filter(Boolean).join(' '),
    });
  }

  return items;
}
