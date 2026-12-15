import { countdownTarget } from './countdown';
import { tagsOf } from './genres';
import { localDate } from './radar';
import type { ReleaseEvent, Seed } from './types';
import { episodeLabel, span, upcomingFor, windowLabel, type UniverseItem } from './universe';

/** A title together with the upcoming release it is being shown for. */
export type Highlight = UniverseItem & { next: ReleaseEvent };

export type ReleaseType = 'MOVIE' | 'NEW_SEASON' | 'NEW_SERIES';

/** What kind of release this is, from the event alone; null for an ordinary weekly episode. */
export function releaseType({ anime, next }: Highlight): ReleaseType | null {
  if (anime.format === 'MOVIE' || next.kind === 'THEATRICAL_RELEASE') return 'MOVIE';
  if (next.episode !== undefined && next.episode !== 1) return null;
  return (next.season !== undefined && next.season > 1) || next.seasonName ? 'NEW_SEASON' : 'NEW_SERIES';
}

export const RELEASE_TYPE_LABEL: Record<ReleaseType, string> = { MOVIE: 'Movie', NEW_SEASON: 'New season', NEW_SERIES: 'New series' };

/** "Season 3 premiere", "Series premiere", "Movie", "Season 2 · Episode 5" or "Episode 60": what the release is, in a few words. */
export function releaseLabel(h: Highlight): string {
  const type = releaseType(h);
  const e = h.next;
  if (type === 'NEW_SEASON') return e.season !== undefined ? `Season ${e.season} premiere` : `${e.seasonName ?? 'New season'} premiere`;
  if (type === 'NEW_SERIES') return 'Series premiere';
  if (type === 'MOVIE') return RELEASE_TYPE_LABEL.MOVIE;
  return episodeLabel(e); // no "Season 1": TMDB often counts later seasons on as season 1 ("Season 1 · Episode 60")
}

/** Every title's soonest upcoming release. */
export function upcomingHighlights(seed: Seed, now: string): Highlight[] {
  return upcomingFor(seed, seed.anime.map((a) => a.id), now).filter((i): i is Highlight => i.next !== undefined);
}

const start = (h: Highlight) => span(h.next.window)?.[0] ?? '￿'; // TBA sorts last

/**
 * Most awaited first: by how widely fans list the title on MAL and AniList before release (lib/anticipation.ts). Titles
 * on neither list follow, by TMDB's popularity score; then the soonest.
 */
export const byAnticipation = (a: Highlight, b: Highlight): number =>
  (b.anime.anticipation ?? -1) - (a.anime.anticipation ?? -1) || (b.anime.popularity ?? -1) - (a.anime.popularity ?? -1) || start(a).localeCompare(start(b));

/** Premieres (series, seasons, films; not weekly episodes), most awaited first. */
export function anticipated(items: Highlight[]): Highlight[] {
  return items.filter((i) => releaseType(i) !== null).sort(byAnticipation);
}

/** Upcoming premieres adapted from Korean comics, most awaited first. */
export const manhwaAdaptations = (items: Highlight[]): Highlight[] => anticipated(items.filter((i) => i.anime.manhwa));

export interface Featured { item: Highlight; reason: 'EDITORIAL' | 'POPULARITY' }

/**
 * The home-page hero. An editor's pick wins while it is still upcoming; otherwise the most awaited title in the hero
 * pool (heroPool), preferring one with art.
 */
export function pickFeatured(seed: Seed, now: string, trending: string[] = []): Featured | null {
  const items = upcomingHighlights(seed, now);
  const pick = seed.apexEventId && seed.events.find((e) => e.id === seed.apexEventId);
  if (pick) {
    const item = items.find((i) => i.anime.id === pick.animeId);
    const still = upcomingFor({ ...seed, events: [pick] }, [pick.animeId], now)[0]?.next;
    if (item && still) return { item: { ...item, next: pick }, reason: 'EDITORIAL' };
  }
  const best = heroOrder(heroPool(items, now, trending))[0];
  return best ? { item: best, reason: 'POPULARITY' } : null;
}

// shortcut: an airing show's next episode joins the hero only within a week, so it always counts down to something soon.
const EPISODE_WINDOW_MS = 7 * 86_400_000;

/**
 * Who can be in the hero: anything upcoming with a running countdown (an exact time or a known day), so a year,
 * season or "TBA" never shows. That is premieres, new seasons and dated films, plus the next episode of a show in this
 * week's trending list (`trending`, anime IDs in rank order) when it airs within a week; long-running shows that are
 * merely popular stay out. Each kind is ordered trending first (rank order), then most awaited (byAnticipation), and the
 * two alternate. Only when nothing has a countdown does it fall back to the premieres.
 */
function heroPool(items: Highlight[], now: string, trending: string[]): Highlight[] {
  const soon = Date.parse(now) + EPISODE_WINDOW_MS;
  const rank = new Map(trending.map((id, i) => [id, i]));
  const pool = items.filter((h) => {
    const target = countdownTarget(h.next);
    return target !== null && (releaseType(h) !== null || (rank.has(h.anime.id) && Date.parse(target.startUtc) <= soon));
  });
  if (pool.length === 0) return anticipated(items);
  const order = (h: Highlight) => rank.get(h.anime.id) ?? trending.length;
  pool.sort((a, b) => order(a) - order(b) || byAnticipation(a, b));
  // Alternate airing shows and premieres/films, so neither fills the whole slideshow.
  const airing = pool.filter((h) => releaseType(h) === null);
  const premieres = pool.filter((h) => releaseType(h) !== null);
  return Array.from({ length: Math.max(airing.length, premieres.length) }, (_, i) => [airing[i], premieres[i]])
    .flat().filter((h): h is Highlight => h !== undefined);
}

// Titles with art first, then those with at least a window; a stable sort keeps the pool's order within each.
const heroScore = (h: Highlight) => (h.anime.posterPath ? 2 : 0) + (h.next.window.precision !== 'TBA' ? 1 : 0);
const heroOrder = (items: Highlight[]) => [...items].sort((a, b) => heroScore(b) - heroScore(a));

export const HERO_SLIDES = 5;

/** The hero slideshow: the featured title (pickFeatured) first, then the next best of the hero pool in the same order. */
export function heroSlides(seed: Seed, now: string, trending: string[] = [], size = HERO_SLIDES): Highlight[] {
  const first = pickFeatured(seed, now, trending);
  if (!first) return [];
  const rest = heroOrder(heroPool(upcomingHighlights(seed, now), now, trending)).filter((h) => h.anime.id !== first.item.anime.id);
  return [first.item, ...rest].slice(0, size);
}

/** A title the viewer pinned, with its soonest upcoming release (any kind, weekly episodes too); null if none is listed. */
export function pinnedHighlight(seed: Seed, now: string, animeId: string): Highlight | null {
  const item = upcomingFor(seed, [animeId], now)[0];
  return item?.next ? { ...item, next: item.next } : null;
}

/**
 * Whole calendar days from today to a release day, counted in the zone the date belongs to (the source's zone for
 * a date-only window, the viewer's zone for an instant). Null when the window has no single day.
 */
export function daysUntil(event: ReleaseEvent, now: string, viewerZone: string): number | null {
  const w = event.window;
  if (w.precision === 'DAY') {
    const today = localDate(now, w.timezone ?? viewerZone);
    return Math.round((Date.parse(`${w.localDate}T00:00Z`) - Date.parse(`${today}T00:00Z`)) / 86_400_000);
  }
  if (w.precision === 'EXACT') {
    const today = localDate(now, viewerZone);
    return Math.round((Date.parse(`${localDate(w.instantUtc, viewerZone)}T00:00Z`) - Date.parse(`${today}T00:00Z`)) / 86_400_000);
  }
  return null;
}

/** Genres and tags across upcoming titles (lib/genres.ts), most common first; a genre with no title never appears. */
export function genreCounts(items: Array<Pick<Highlight, 'anime'>>): Array<{ genre: string; count: number }> {
  const counts = new Map<string, number>();
  for (const { anime } of items) for (const g of tagsOf(anime)) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts].map(([genre, count]) => ({ genre, count })).sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

/** A short release date for a poster tile: the day when known, otherwise the window, never more exact than the source. */
export function tileWhen(event: ReleaseEvent, timeZone: string): string {
  const w = event.window;
  const day = (date: Date, zone: string) => new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  if (w.precision === 'EXACT') return day(new Date(w.instantUtc), timeZone);
  if (w.precision === 'DAY') return day(new Date(`${w.localDate}T00:00Z`), 'UTC'); // a calendar date, so no zone shift
  if (w.precision === 'TBA') return 'Date TBA';
  return windowLabel(w, timeZone);
}

/** "Japan", "India"... or "Region unknown"; never implies a worldwide release. */
export const regionName = (event: ReleaseEvent) => (event.region ? regionNames.of(event.region) ?? event.region : 'Region unknown');
