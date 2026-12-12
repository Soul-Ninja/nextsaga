import { firstShown } from './home';
import type { Anime, ReleaseEvent, ReleaseWindow, Season, Seed } from './types';

const SEASON_MONTH: Record<Season, number> = { WINTER: 1, SPRING: 4, SUMMER: 7, FALL: 10 };
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

// First day of a month as YYYY-MM-DD; month 13 rolls into the next year.
export const monthStart = (year: number, month: number) =>
  `${year + Math.floor((month - 1) / 12)}-${String(((month - 1) % 12) + 1).padStart(2, '0')}-01`;

/** Sortable earliest start and exclusive end of a window (dates or instants); null for TBA. */
export function span(w: ReleaseWindow): [start: string, end: string] | null {
  switch (w.precision) {
    case 'EXACT': return [w.instantUtc, w.instantUtc];
    case 'DAY': return [w.localDate, new Date(Date.parse(`${w.localDate}T00:00Z`) + 86_400_000).toISOString().slice(0, 10)];
    case 'MONTH': return [monthStart(w.year, w.month), monthStart(w.year, w.month + 1)];
    case 'SEASON': return [monthStart(w.year, SEASON_MONTH[w.season]), monthStart(w.year, SEASON_MONTH[w.season] + 3)];
    case 'YEAR': return [`${w.year}-01-01`, `${w.year + 1}-01-01`];
    case 'TBA': return null;
  }
}

const dayIn = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));

const DONE = new Set<ReleaseEvent['status']>(['RELEASED', 'BROADCAST_AIRED']);

export function isUpcoming(event: ReleaseEvent, now: string): boolean {
  if (DONE.has(event.status)) return false;
  const w = event.window;
  if (w.precision === 'EXACT') return Date.parse(w.instantUtc) >= Date.parse(now);
  // A dated release is over when its day has ended where it happens (Japan for a Japan TV date), not in UTC.
  if (w.precision === 'DAY') return dayIn(now, w.timezone ?? 'UTC') <= w.localDate;
  const s = span(w);
  return s === null || s[1] > new Date(now).toISOString().slice(0, 10); // window not yet over (UTC date)
}

export interface UniverseItem {
  anime: Anime;
  next?: ReleaseEvent;
  dateChanged: boolean;
}

/** Each followed title's soonest remaining release, by the earliest date its window allows. */
export function upcomingFor(seed: Seed, animeIds: string[], now: string): UniverseItem[] {
  const animeById = new Map(seed.anime.map((a) => [a.id, a]));
  const startOf = (e: ReleaseEvent) => span(e.window)?.[0] ?? '\uffff'; // TBA sorts last
  return animeIds.flatMap((id) => {
    const anime = animeById.get(id);
    if (!anime) return [];
    const next = seed.events
      .filter((e) => e.animeId === id && isUpcoming(e, now))
      .sort((a, b) => startOf(a).localeCompare(startOf(b)))[0];
    return [{ anime, next, dateChanged: next ? dateMoved(next) : false }];
  });
}

const RANK: Record<ReleaseWindow['precision'], number> = { TBA: 0, YEAR: 1, SEASON: 2, MONTH: 3, DAY: 4, EXACT: 5 };

/**
 * True when a newer window only makes an older one more precise and stays inside it (TBA -> a date, July 2027 ->
 * Jul 3, 2027, a day -> a time that day): an announcement, not a postponement.
 */
export function narrows(previous: ReleaseWindow, current: ReleaseWindow): boolean {
  if (RANK[current.precision] <= RANK[previous.precision]) return false; // same precision or vaguer: a real change
  const outer = span(previous);
  if (!outer) return true; // TBA -> anything is the first date
  const zone = previous.precision === 'DAY' && previous.timezone ? previous.timezone : 'UTC';
  const start = current.precision === 'EXACT' ? dayIn(current.instantUtc, zone) : span(current)![0];
  return start >= outer[0] && start < outer[1];
}

/** True when a release's date really moved (postponed, brought forward, or made vaguer), not only announced more precisely. */
export function dateMoved(event: ReleaseEvent): boolean {
  const steps = event.history ?? [];
  return steps.some((h, i) => !narrows(h.previous, steps[i + 1]?.previous ?? event.window));
}

/** A release date at exactly the precision the source gave, never more. */
/** A date with no time (e.g. a Japan TV date from TMDB) as "Jul 3, 2024", never shifted into another zone. */
export const calendarDate = (date: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T00:00Z`));

/** "12 episodes · Japan TV from Jul 3, 2024", or "starts" for a season that has not begun. */
export function seasonFacts(s: { episodeCount: number; airDate?: string }, now: string, home = 'JP'): string {
  const started = !!s.airDate && s.airDate <= now.slice(0, 10);
  return [
    s.episodeCount > 0 && `${s.episodeCount} ${s.episodeCount === 1 ? 'episode' : 'episodes'}`,
    s.airDate && firstShown(calendarDate(s.airDate), started, home),
  ].filter(Boolean).join(' · ');
}

export function windowLabel(w: ReleaseWindow, timeZone: string): string {
  const utc = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00Z`));
  switch (w.precision) {
    case 'EXACT':
      return new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
        .format(new Date(w.instantUtc));
    case 'DAY': return utc(w.localDate, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); // no time given, so none shown
    case 'MONTH': return utc(monthStart(w.year, w.month), { month: 'long', year: 'numeric' });
    case 'SEASON': return `${w.season[0]}${w.season.slice(1).toLowerCase()} ${w.year}`;
    case 'YEAR': return String(w.year);
    case 'TBA': return 'Release date TBA';
  }
}

/** A release date as windowLabel gives it, marked when the time is inferred from a weekly broadcast slot. */
export const whenLabel = (event: ReleaseEvent, timeZone: string) =>
  `${windowLabel(event.window, timeZone)}${event.expectedTime ? ' (expected)' : ''}`;

/** Where an event happens, without implying anything beyond its region and platform. */
export function whereLabel(event: ReleaseEvent): string {
  const country = event.region ? regionNames.of(event.region) ?? event.region : 'region unknown';
  if (event.kind === 'STREAMING_RELEASE') return `Streaming on ${event.platform ?? 'an unconfirmed platform'} in ${country}`;
  if (event.kind === 'THEATRICAL_RELEASE') return `In cinemas in ${country}`;
  if (event.kind === 'TV_BROADCAST') return `TV broadcast in ${country}${event.platform ? ` on ${event.platform}` : ''}`;
  return event.kind === 'TRAILER' ? 'Trailer' : 'Announcement';
}

/**
 * whereLabel, shortened for dense lists ("TV in Japan · TV Tokyo"). It still names the country, so a Japanese
 * broadcast never reads as worldwide streaming.
 */
export function shortWhere(event: ReleaseEvent): string {
  const country = event.region ? regionNames.of(event.region) ?? event.region : 'region unknown';
  if (event.kind === 'TV_BROADCAST') return `TV in ${country}${event.platform ? ` · ${event.platform}` : ''}`;
  if (event.kind === 'THEATRICAL_RELEASE') return `Cinemas in ${country}`;
  return whereLabel(event);
}

/** "Episode 10", or "Season 2 · Episode 3" once there is more than one season; "" when neither is known. */
export function episodeLabel(event: Pick<ReleaseEvent, 'season' | 'episode'>): string {
  const season = event.season !== undefined && event.season > 1 ? `Season ${event.season}` : '';
  const episode = event.episode !== undefined ? `Episode ${event.episode}` : '';
  return [season, episode].filter(Boolean).join(' · ') || (event.season !== undefined ? `Season ${event.season}` : '');
}

export const titleOf = (anime: Anime) => Object.values(anime.titles)[0] ?? anime.slug;

export const STATUS_LABEL: Record<ReleaseEvent['status'], string> = {
  ANNOUNCED: 'Announced',
  IN_PRODUCTION: 'In production',
  SCHEDULED: 'Scheduled',
  DELAYED: 'Delayed',
  BROADCAST_AIRING: 'On air now',
  BROADCAST_AIRED: 'Aired',
  STREAMING_CONFIRMED: 'Streaming date confirmed',
  STREAMING_AVAILABLE: 'Available to stream',
  RELEASED: 'Released',
  UNKNOWN: 'Status unknown',
};
