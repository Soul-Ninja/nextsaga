import { getJson } from './http';
import { asOpener, HOME_ZONE, homeOf, seasonOpener } from './home';
import type { ReleaseEvent, ReleaseWindow, Season, Seed, SourceEvidence } from './types';

// MyAnimeList supplies each show's weekly broadcast slot in Japan and the announced dates of upcoming sequels; never
// images (approved with limits, see docs/DATA_SOURCES.md).
const API = 'https://api.myanimelist.net/v2';
const FIELDS = 'alternative_titles,broadcast,status,media_type';
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;

export interface MalShow {
  id: number;
  titles: string[];
  day: (typeof DAYS)[number];
  time: string; // HH:MM in Japan time, as MAL lists it
}

const record = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** One MAL list entry -> a show with a usable weekly slot, or null. MAL is an external source: everything is checked. */
export function parseMalNode(node: unknown): MalShow | null {
  if (!record(node) || !Number.isSafeInteger(node.id) || (node.id as number) <= 0 || !text(node.title)) return null;
  if (node.media_type !== undefined && node.media_type !== 'tv') return null;
  const b = node.broadcast;
  if (!record(b) || !DAYS.includes(b.day_of_the_week as MalShow['day']) || typeof b.start_time !== 'string') return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start_time)) return null;
  const alt = record(node.alternative_titles) ? node.alternative_titles : {};
  const synonyms = Array.isArray(alt.synonyms) ? alt.synonyms.filter(text) : [];
  return {
    id: node.id as number,
    titles: [node.title, alt.en, alt.ja, ...synonyms].filter(text),
    day: b.day_of_the_week as MalShow['day'],
    time: b.start_time,
  };
}

/** Shows currently airing plus this and next season, with their weekly slots: about 3 requests per refresh. */
export async function fetchMalShows(clientId: string, now = new Date().toISOString(), fetchImpl: typeof fetch = fetch): Promise<MalShow[]> {
  const date = new Date(now);
  const seasonIndex = Math.floor(date.getUTCMonth() / 3);
  const thisSeason = `${date.getUTCFullYear()}/${SEASONS[seasonIndex]}`;
  const nextSeason = seasonIndex === 3 ? `${date.getUTCFullYear() + 1}/winter` : `${date.getUTCFullYear()}/${SEASONS[seasonIndex + 1]}`;
  const query = `limit=500&nsfw=false&fields=${FIELDS}`;
  const paths = [
    `/anime/ranking?ranking_type=airing&${query}`, // long-running shows that started in earlier seasons
    `/anime/season/${thisSeason}?${query}`,
    `/anime/season/${nextSeason}?${query}`,
  ];
  const pages = await Promise.all(paths.map((p) =>
    getJson<unknown>(`MAL ${p.split('?')[0]}`, `${API}${p}`, { 'X-MAL-CLIENT-ID': clientId }, fetchImpl)));
  const shows = new Map<number, MalShow>();
  for (const page of pages) {
    for (const item of record(page) && Array.isArray(page.data) ? page.data : []) {
      const show = parseMalNode(record(item) ? item.node : null);
      if (show) shows.set(show.id, show);
    }
  }
  return [...shows.values()];
}

// Exact comparison after folding case, width and punctuation; no fuzzy matching, so a wrong show is never paired.
export const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Film titles, adding "Example 2" for "Example II" and "Example Part 2": sites number the same film differently. */
export const filmTitles = (titles: string[]): string[] => titles.flatMap((t) => {
  const m = /^(.+?)\s+(?:part\s+)?(II|III|IV|V|\d)$/i.exec(t.normalize('NFKC').trim());
  const n = m && (ROMAN.indexOf(m[2]!.toUpperCase()) > 0 ? ROMAN.indexOf(m[2]!.toUpperCase()) : Number(m[2]));
  return n ? [`${m[1]} ${n}`, t] : [t];
});

/** The single MAL show sharing a title with these titles, or null when there is none or more than one. */
export function matchShow(titles: string[], shows: MalShow[]): MalShow | null {
  const wanted = new Set(titles.map(fold).filter(Boolean));
  const hits = shows.filter((s) => s.titles.some((t) => wanted.has(fold(t))));
  return hits.length === 1 ? hits[0]! : null;
}

function offsetMinutes(timeZone: string, at: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/**
 * The UTC instant of a weekly slot on a given Tokyo date. Japanese late-night slots (e.g. Saturday 01:28) are often
 * listed under the previous evening's date, so the slot may fall on the next day; any other weekday mismatch -> null.
 */
export function slotInstant(localDate: string, show: Pick<MalShow, 'day' | 'time'>): string | null {
  const weekday = new Date(`${localDate}T00:00Z`).getUTCDay();
  const target = DAYS.indexOf(show.day);
  const hours = Number(show.time.slice(0, 2));
  let date = localDate;
  if (target !== weekday) {
    if (target !== (weekday + 1) % 7 || hours >= 6) return null;
    date = new Date(Date.parse(`${localDate}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  }
  const wallClock = Date.parse(`${date}T${show.time}:00Z`);
  return new Date(wallClock - offsetMinutes('Asia/Tokyo', new Date(wallClock)) * 60_000).toISOString().replace('.000Z', 'Z');
}

/**
 * Upgrades Tokyo-date TV broadcasts to an expected time from MAL's weekly slot. Only events with a single title match
 * and a matching weekday change; everything else is left exactly as TMDB gave it.
 */
export function withBroadcastTimes(seed: Seed, shows: MalShow[], now = new Date().toISOString()): Seed {
  const evidence: SourceEvidence[] = [];
  const animeById = new Map(seed.anime.map((a) => [a.id, a]));
  const events = seed.events.map((e) => {
    const w = e.window;
    if (e.kind !== 'TV_BROADCAST' || w.precision !== 'DAY' || w.timezone !== 'Asia/Tokyo') return e;
    const anime = animeById.get(e.animeId);
    const show = anime && anime.format !== 'MOVIE' ? matchShow(Object.values(anime.titles), shows) : null;
    const instant = show && slotInstant(w.localDate, show);
    if (!show || !instant) return e;
    const id = `ev-mal-${show.id}`;
    if (!evidence.some((x) => x.id === id) && !seed.evidence.some((x) => x.id === id)) {
      const day = show.day[0]!.toUpperCase() + show.day.slice(1);
      evidence.push({
        id, sourceName: 'MyAnimeList', url: `https://myanimelist.net/anime/${show.id}`,
        claim: `Weekly broadcast slot: ${day}s ${show.time} JST`, observedAt: now, confidence: 'SECONDARY', rightsStatus: 'APPROVED',
      });
    }
    return { ...e, window: { precision: 'EXACT' as const, instantUtc: instant, timezone: 'Asia/Tokyo' }, expectedTime: true, evidenceIds: [...e.evidenceIds, id] };
  });
  return { ...seed, events, evidence: [...seed.evidence, ...evidence] };
}

// ---- Announced sequels ("… Season 2"), new series and films from MAL's upcoming list, with only the date precision MAL gives.

export interface MalUpcoming {
  id: number;
  titles: string[]; // the series' own titles, English first, with the "Season N" suffix removed
  format: 'TV' | 'MOVIE';
  season: number; // 1 for a new series or a film, 0 for a later season or part that is not simply numbered (its count still ranks)
  fans?: number; // how many MAL users list it; only used to rank (lib/anticipation.ts)
  window: ReleaseWindow;
  listed: string; // how MAL states the start, for the evidence note
}

const SEQUEL = /\s*(?:season\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\s+season)\s*$/i;
// A season or part number anywhere in a title: not a new series, even when SEQUEL cannot tell which season it is.
const LATER = /(?:season|part|cour)\s*(?:[2-9]|\d\d)|(?:[2-9]|\d\d)(?:nd|rd|th)\s+season|final\s+season|第\s*[2-9]\s*(?:期|クール)/i;
const SEASON_END: Record<Season, string> = { WINTER: '03-31', SPRING: '06-30', SUMMER: '09-30', FALL: '12-31' };

function malWindow(date: unknown, season: unknown): { window: ReleaseWindow; listed: string } | null {
  const s = record(season) && Number.isInteger(season.year) && typeof season.season === 'string' &&
    (SEASONS as readonly string[]).includes(season.season) ? { year: season.year as number, season: season.season.toUpperCase() as Season } : null;
  const listedSeason = s ? `${s.season[0]}${s.season.slice(1).toLowerCase()} ${s.year}` : '';
  if (typeof date === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00Z`))) {
      return { window: { precision: 'DAY', localDate: date, timezone: 'Asia/Tokyo' }, listed: date };
    }
    const m = /^(\d{4})-(\d{2})$/.exec(date);
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { window: { precision: 'MONTH', year: Number(m[1]), month: Number(m[2]) }, listed: date };
    if (/^\d{4}$/.test(date)) {
      return s?.year === Number(date) ? { window: { precision: 'SEASON', ...s }, listed: listedSeason } : { window: { precision: 'YEAR', year: Number(date) }, listed: date };
    }
    if (date) return null; // a shape we do not understand: better nothing than a wrong date
  }
  return s ? { window: { precision: 'SEASON', ...s }, listed: listedSeason } : { window: { precision: 'TBA' }, listed: 'no date yet' };
}

// The last day a window could still be in the future; TBA never ends.
function lastDay(w: ReleaseWindow): string | null {
  switch (w.precision) {
    case 'DAY': return w.localDate;
    case 'MONTH': return `${w.year}-${String(w.month).padStart(2, '0')}-31`;
    case 'SEASON': return `${w.year}-${SEASON_END[w.season]}`;
    case 'YEAR': return `${w.year}-12-31`;
    default: return null;
  }
}

/** One entry of MAL's upcoming list -> an announced TV series or film, or null for anything else or anything already past. */
export function parseMalUpcoming(node: unknown, now = new Date().toISOString()): MalUpcoming | null {
  if (!record(node) || !Number.isSafeInteger(node.id) || (node.id as number) <= 0 || !text(node.title)) return null;
  const format = node.media_type === 'tv' ? 'TV' : node.media_type === 'movie' ? 'MOVIE' : null;
  if (!format || node.status !== 'not_yet_aired') return null;
  const alt = record(node.alternative_titles) ? node.alternative_titles : {};
  let season = 0;
  const all = [alt.en, node.title, alt.ja].filter(text); // English first: the TMDB lookup searches with it
  const titles: string[] = [];
  for (const t of format === 'TV' ? all : []) {
    const m = SEQUEL.exec(t);
    if (!m || m.index === 0) continue;
    const n = Number(m[1] ?? m[2]);
    if (season && n !== season) return null; // titles disagree about which season this is
    season = n;
    titles.push(t.slice(0, m.index));
  }
  const start = malWindow(node.start_date, node.start_season);
  if (!start) return null;
  const end = lastDay(start.window);
  if (end && end < now.slice(0, 10)) return null; // MAL has not caught up: the date has passed
  const fans = Number.isSafeInteger(node.num_list_users) && (node.num_list_users as number) > 0 ? node.num_list_users as number : undefined;
  return { id: node.id as number, titles: season > 1 ? titles : format === 'MOVIE' ? filmTitles(all) : all, format, season: season > 1 ? season : format === 'TV' && all.some((t) => LATER.test(t)) ? 0 : 1, ...(fans && { fans }), ...start };
}

/** MAL's upcoming list, most popular first: one request per refresh. */
export async function fetchMalUpcoming(clientId: string, now = new Date().toISOString(), fetchImpl: typeof fetch = fetch): Promise<MalUpcoming[]> {
  const page = await getJson<unknown>('MAL /anime/ranking upcoming',
    `${API}/anime/ranking?ranking_type=upcoming&limit=500&nsfw=false&fields=alternative_titles,start_date,start_season,status,media_type,num_list_users`,
    { 'X-MAL-CLIENT-ID': clientId }, fetchImpl);
  const found = new Map<number, MalUpcoming>();
  for (const item of record(page) && Array.isArray(page.data) ? page.data : []) {
    const u = parseMalUpcoming(record(item) ? item.node : null, now);
    if (u && !found.has(u.id)) found.set(u.id, u);
  }
  return [...found.values()];
}

/** The announced season MAL lists for these titles (the earliest when several are), or null; null too when two entries claim it. */
export function matchUpcoming(titles: string[], upcoming: MalUpcoming[]): MalUpcoming | null {
  const wanted = new Set(titles.map(fold).filter(Boolean));
  const hits = upcoming.filter((u) => u.titles.some((t) => wanted.has(fold(t))));
  const first = hits.filter((u) => u.season === Math.min(...hits.map((h) => h.season)));
  return first.length === 1 ? first[0]! : null;
}

/**
 * Adds "Season N" and new-series announcements from MAL to TV titles that TMDB has no date for. TMDB's own date for that
 * season (or a later one) always wins; a dateless TMDB "announced" entry is replaced by MAL's more specific one, and a
 * TMDB episode on the day the season starts becomes its premiere (seasonOpener). A new
 * series is only ever a title that has not aired: a remake must not land on the old show of the same name.
 */
export function withUpcomingSeasons(seed: Seed, upcoming: MalUpcoming[], now = new Date().toISOString()): Seed {
  const added: ReleaseEvent[] = [];
  const evidence: SourceEvidence[] = [];
  const replaced = new Set<string>();
  const openers = new Map<string, ReleaseEvent>();
  for (const anime of seed.anime) {
    if (anime.format === 'MOVIE') continue;
    const sequel = matchUpcoming(Object.values(anime.titles), upcoming.filter((u) => u.format === 'TV' && (u.season > 1 || (u.season === 1 && !anime.aired))));
    if (!sequel) continue;
    const own = seed.events.filter((e) => e.animeId === anime.id);
    if (own.some((e) => (e.season ?? 0) >= sequel.season)) continue;
    if (sequel.season === 1 && own.some((e) => e.window.precision !== 'TBA' || sequel.window.precision === 'TBA')) continue; // nothing to add
    own.filter((e) => e.window.precision === 'TBA' && e.season === undefined).forEach((e) => replaced.add(e.id));
    const evidenceId = `ev-mal-upcoming-${sequel.id}`;
    if (!evidence.some((x) => x.id === evidenceId) && !seed.evidence.some((x) => x.id === evidenceId)) {
      evidence.push({
        id: evidenceId, sourceName: 'MyAnimeList', url: `https://myanimelist.net/anime/${sequel.id}`,
        claim: `${sequel.season > 1 ? `Season ${sequel.season} listed` : 'Listed'} as not yet aired, starting ${sequel.listed}`, observedAt: now, confidence: 'SECONDARY', rightsStatus: 'APPROVED',
      });
    }
    const opener = sequel.season > 1 && seasonOpener(own, sequel.window, homeOf(anime));
    if (opener) {
      openers.set(opener.id, asOpener(opener, { season: sequel.season }, evidenceId));
      continue;
    }
    added.push({
      id: `${anime.id}-s${sequel.season}-mal`, animeId: anime.id, kind: 'TV_BROADCAST', region: homeOf(anime), season: sequel.season, episode: 1,
      window: sequel.window.precision === 'DAY' ? { ...sequel.window, timezone: HOME_ZONE[homeOf(anime)] } : sequel.window, status: 'ANNOUNCED', evidenceIds: [evidenceId], lastVerifiedAt: now, updatedAt: now,
    });
  }
  if (added.length === 0 && openers.size === 0) return seed;
  return { ...seed, events: [...seed.events.filter((e) => !replaced.has(e.id)).map((e) => openers.get(e.id) ?? e), ...added], evidence: [...seed.evidence, ...evidence] };
}
