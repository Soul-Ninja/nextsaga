import { fold } from './mal';
import type { ReleaseEvent, ReleaseWindow, Seed, SourceEvidence } from './types';

// AniList (approved with limits by the owner, 2026-12-08; see docs/DATA_SOURCES.md): a title's characters, their
// main/supporting role and picture, and its seasons (each sequel entry, with its episode count and dates), a few
// requests per title page, cached. Pictures are shown from AniList's own server.
const API = 'https://graphql.anilist.co';
const CHARACTERS_MAX = 12;
// AniList's character pictures only; its "default" placeholder is left out so the page shows its own plain tile.
const IMAGE = /^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/character\/medium\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/;

export interface Character { name: string; role: 'MAIN' | 'SUPPORTING'; image?: string }
/** A date as precise as AniList lists it: a year, a month or a day (Japan dates, no time). */
export interface PartialDate { year: number; month?: number; day?: number }
export type SeasonStatus = 'FINISHED' | 'RELEASING' | 'NOT_YET_RELEASED' | 'CANCELLED' | 'HIATUS';
/** One season as AniList lists it: each season or part is its own entry, linked to the next as its sequel. */
export interface AniSeason {
  anilistId: number; name: string; episodes?: number; status?: SeasonStatus; start?: PartialDate;
  trailer?: string; // YouTube video ID of the season's trailer or teaser, linked out to YouTube
  officialSite?: string; // the season's official website, as AniList lists it
}
export interface AniListTitle { anilistId: number; characters: Character[]; seasons: AniSeason[] }

// AniList answers two levels of nested relations per request (the third comes back empty), so a long series is
// followed with more requests, from the last season reached.
const SEASON_FIELDS = 'id format episodes status startDate { year month day } title { english romaji } trailer { id site } externalLinks { site url }';
const RELATIONS = `relations { edges { relationType node { ${SEASON_FIELDS} relations { edges { relationType node { ${SEASON_FIELDS} } } } } } }`;
const QUERY = `query ($q: String) {
  Page(perPage: 5) {
    media(search: $q, type: ANIME, isAdult: false) {
      ${SEASON_FIELDS} title { native }
      characters(sort: [ROLE, RELEVANCE, ID], perPage: 16) { edges { role node { name { full } image { medium } } } }
      ${RELATIONS}
    }
  }
}`;
const NEXT_QUERY = `query ($id: Int) { Media(id: $id, type: ANIME) { ${SEASON_FIELDS} ${RELATIONS} } }`;
// shortcut: at most 5 requests (about 9 seasons) per title; raise if long series stop short, within AniList's 30 a minute.
const MAX_REQUESTS = 5;
const SERIES_FORMATS = ['TV', 'TV_SHORT', 'ONA'];
const STATUSES: SeasonStatus[] = ['FINISHED', 'RELEASING', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS'];

type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(row) : []);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/**
 * The characters of the one AniList entry titled exactly like this title (and of the same kind, film or series), or
 * null when none or several match: a wrong title's characters are worse than none. Main characters come first.
 */
export function pickCharacters(data: unknown, titles: string[], format: 'TV' | 'MOVIE'): AniListTitle | null {
  const wanted = new Set(titles.map(fold).filter(Boolean));
  const media = rows(row(data) && row(data.data) && row(data.data.Page) ? data.data.Page.media : undefined).filter((m) => {
    const t = row(m.title) ? m.title : {};
    return Number.isSafeInteger(m.id) && (m.id as number) > 0 && (format === 'MOVIE') === (m.format === 'MOVIE') &&
      [t.english, t.romaji, t.native].some((x) => text(x) && wanted.has(fold(x)));
  });
  if (media.length !== 1) return null;
  const m = media[0]!;
  const characters = rows(row(m.characters) ? m.characters.edges : undefined).flatMap((e): Character[] => {
    const node = row(e.node) ? e.node : {};
    const name = row(node.name) ? node.name.full : undefined;
    const image = row(node.image) ? node.image.medium : undefined;
    if ((e.role !== 'MAIN' && e.role !== 'SUPPORTING') || !text(name)) return [];
    return [{ name: name.trim(), role: e.role, ...(typeof image === 'string' && IMAGE.test(image) && { image }) }];
  });
  characters.sort((a, b) => (a.role === b.role ? 0 : a.role === 'MAIN' ? -1 : 1)); // stable: AniList's order within each role
  return { anilistId: m.id as number, characters: characters.slice(0, CHARACTERS_MAX), seasons: [] };
}

/** The exact-match entry itself (for following its sequels), as pickCharacters chose it. */
function matchedMedia(data: unknown, anilistId: number): Row | null {
  return rows(row(data) && row(data.data) && row(data.data.Page) ? data.data.Page.media : undefined).find((m) => m.id === anilistId) ?? null;
}

function partialDate(v: unknown): PartialDate | undefined {
  if (!row(v) || !Number.isInteger(v.year) || (v.year as number) < 1900 || (v.year as number) > 2200) return undefined;
  const month = Number.isInteger(v.month) && (v.month as number) >= 1 && (v.month as number) <= 12 ? v.month as number : undefined;
  const day = month && Number.isInteger(v.day) && (v.day as number) >= 1 && (v.day as number) <= 31 ? v.day as number : undefined;
  return { year: v.year as number, ...(month && { month }), ...(day && { day }) };
}

/** The next season: the entry's sequel that is itself a series (not a film, special or spin-off). */
const sequelOf = (m: Row): Row | undefined =>
  rows(row(m.relations) ? m.relations.edges : undefined)
    .find((e) => e.relationType === 'SEQUEL' && row(e.node) && SERIES_FORMATS.includes(e.node.format as string))?.node as Row | undefined;

/**
 * Follows sequels from `start` through the nested relations it carries. Returns the entries reached and, when the
 * nesting ran out before the series did, the last entry to continue from with another request.
 */
export function walkSequels(start: Row, seen: Set<number>): { entries: Row[]; continueFrom: Row | null } {
  const entries: Row[] = [];
  let m: Row | undefined = start;
  for (;;) {
    if (!('relations' in m)) return { entries, continueFrom: m }; // nesting ran out here
    const next = sequelOf(m);
    if (!next || !Number.isSafeInteger(next.id) || seen.has(next.id as number)) return { entries, continueFrom: null };
    seen.add(next.id as number);
    entries.push(next);
    m = next;
  }
}

/** "Season 2 Part 2" from "Re:Example Season 2 Part 2" when the first season is "Re:Example"; the first is "Season 1". */
export function seasonName(entry: Row, first: Row, index: number): string {
  const t = row(entry.title) ? entry.title : {};
  const base = row(first.title) ? first.title : {};
  for (const lang of ['english', 'romaji'] as const) {
    const own = t[lang];
    const root = base[lang];
    if (text(own) && text(root) && own.toLowerCase().startsWith(root.toLowerCase())) {
      const rest = own.slice(root.length).replace(/^[\s:：\-–—]+/, '').trim();
      if (rest) return rest;
      if (index === 0) return 'Season 1';
    }
  }
  if (index === 0) return 'Season 1';
  return text(t.english) ? t.english.trim() : text(t.romaji) ? t.romaji.trim() : `Season ${index + 1}`;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const trailerOf = (v: unknown) => (row(v) && v.site === 'youtube' && typeof v.id === 'string' && YOUTUBE_ID.test(v.id) ? v.id : undefined);
/** The "Official Site" link, only as a plain http(s) address: it becomes a link on our pages. */
function officialSiteOf(links: unknown): string | undefined {
  const raw = rows(links).find((l) => l.site === 'Official Site')?.url;
  if (typeof raw !== 'string' || raw.length > 300) return undefined;
  try {
    const u = new URL(raw);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** Entries in order -> seasons, with only the facts AniList gives. */
export function toSeasons(entries: Row[]): AniSeason[] {
  const first = entries[0];
  if (!first) return [];
  return entries.flatMap((e, i) => {
    if (!Number.isSafeInteger(e.id) || (e.id as number) <= 0) return [];
    const start = partialDate(e.startDate);
    return [{
      anilistId: e.id as number, name: seasonName(e, first, i),
      ...(Number.isSafeInteger(e.episodes) && (e.episodes as number) > 0 && { episodes: e.episodes as number }),
      ...(STATUSES.includes(e.status as SeasonStatus) && { status: e.status as SeasonStatus }),
      ...(start && { start }),
      ...(trailerOf(e.trailer) && { trailer: trailerOf(e.trailer) }),
      ...(officialSiteOf(e.externalLinks) && { officialSite: officialSiteOf(e.externalLinks) }),
    }];
  });
}

async function post(query: string, variables: Record<string, unknown>, fetchImpl: typeof fetch): Promise<unknown> {
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`AniList failed: HTTP ${res.status}`);
  return res.json();
}

/**
 * A title's characters and, for a series, its seasons: one search, then up to four more requests to follow a long
 * series. Throws on a failed or rate-limited request (the caller falls back to TMDB alone); never retries.
 */
export async function fetchAniList(titles: string[], format: 'TV' | 'MOVIE', fetchImpl: typeof fetch = fetch): Promise<AniListTitle | null> {
  const q = titles.find(text)?.slice(0, 100);
  if (!q) return null;
  const data = await post(QUERY, { q }, fetchImpl);
  const found = pickCharacters(data, titles, format);
  const first = found && format === 'TV' ? matchedMedia(data, found.anilistId) : null;
  if (!found || !first) return found;
  const seen = new Set([found.anilistId]);
  const entries = [first];
  let step = walkSequels(first, seen);
  for (let requests = 1; ; requests++) {
    entries.push(...step.entries);
    if (!step.continueFrom || requests >= MAX_REQUESTS) break;
    const next = await post(NEXT_QUERY, { id: step.continueFrom.id }, fetchImpl);
    const media = row(next) && row(next.data) && row(next.data.Media) ? next.data.Media : null;
    if (!media) break;
    step = walkSequels(media, seen);
  }
  return { ...found, seasons: toSeasons(entries) };
}

// ---- Placing TMDB's episodes in AniList's seasons, by Japan air date.

/** The first day a partial date could be, as YYYY-MM-DD. */
export const earliestDay = (d: PartialDate) => `${d.year}-${String(d.month ?? 1).padStart(2, '0')}-${String(d.day ?? 1).padStart(2, '0')}`;

/**
 * The episodes that aired in season `index`: from its start up to the next season's start. A season with no start
 * date gets none (it has not been dated, so nothing can be placed in it).
 */
export function episodesInSeason<E extends { airDate?: string }>(seasons: AniSeason[], index: number, episodes: E[]): E[] {
  const s = seasons[index];
  if (!s?.start) return [];
  const from = earliestDay(s.start);
  const nextStart = seasons.slice(index + 1).find((x) => x.start)?.start;
  const until = nextStart ? earliestDay(nextStart) : null;
  return episodes.filter((e) => e.airDate && e.airDate >= from && (!until || e.airDate < until));
}

/** "Apr 4, 2016", "Apr 2016" or "2016": exactly as precise as the date, never shifted into another zone. */
export function partialLabel(d: PartialDate): string {
  const at = new Date(`${earliestDay(d)}T00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(at);
  return d.day ? f({ month: 'short', day: 'numeric', year: 'numeric' }) : d.month ? f({ month: 'short', year: 'numeric' }) : String(d.year);
}

/** "25 episodes · Japan TV from Apr 4, 2016", "Announced · 2027", "Cancelled". */
export function aniSeasonFacts(s: AniSeason): string {
  const when = s.start ? partialLabel(s.start) : '';
  const state =
    s.status === 'NOT_YET_RELEASED' ? ['Announced', when].filter(Boolean).join(' · ')
    : s.status === 'CANCELLED' ? 'Cancelled'
    : s.status === 'HIATUS' ? ['On hiatus', when && `Japan TV from ${when}`].filter(Boolean).join(' · ')
    : when && `Japan TV from ${when}`;
  return [s.episodes && s.status !== 'NOT_YET_RELEASED' && `${s.episodes} ${s.episodes === 1 ? 'episode' : 'episodes'}`, state].filter(Boolean).join(' · ');
}

/** The official site of the newest season that has one: a sequel's own site is the one with its news. */
export const officialSite = (seasons: AniSeason[]) => [...seasons].reverse().find((s) => s.officialSite)?.officialSite;

// ---- Announced seasons as releases on a title page.

/** 5 from "Season 5" or "5th Season"; undefined for a season known only by name ("Golden Land Arc"). */
export function seasonNumberOf(name: string): number | undefined {
  const m = /^(?:season\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\s+season)$/i.exec(name.trim());
  return m ? Number(m[1] ?? m[2]) : undefined;
}

function windowOf(d: PartialDate | undefined): ReleaseWindow {
  if (!d) return { precision: 'TBA' };
  if (d.day) return { precision: 'DAY', localDate: earliestDay(d), timezone: 'Asia/Tokyo' };
  if (d.month) return { precision: 'MONTH', year: d.year, month: d.month };
  return { precision: 'YEAR', year: d.year };
}
// The last day a start date could still be; a "not yet released" season whose date has passed is stale, not upcoming.
const lastDay = (d: PartialDate) => d.day ? earliestDay(d) : `${d.year}-${String(d.month ?? 12).padStart(2, '0')}-31`;

/**
 * Adds the seasons AniList lists as not yet released to this title's releases, at AniList's own precision. A season
 * TMDB or MyAnimeList already announces is left to them: one with that season number or later, or, for a season
 * known only by name, any other new-season premiere. A dateless TMDB "announced" entry is replaced.
 */
export function withAnnouncedSeasons(seed: Seed, animeId: string, seasons: AniSeason[], now = new Date().toISOString()): Seed {
  const own = seed.events.filter((e) => e.animeId === animeId);
  const premieres = own.filter((e) => e.episode === 1 && (e.season ?? 1) > 1);
  const added: ReleaseEvent[] = [];
  const evidence: SourceEvidence[] = [];
  for (const s of seasons) {
    if (s.status !== 'NOT_YET_RELEASED' || (s.start && lastDay(s.start) < now.slice(0, 10))) continue;
    const n = seasonNumberOf(s.name);
    if (n !== undefined ? own.some((e) => (e.season ?? 0) >= n) : premieres.length > 0) continue;
    const evidenceId = `ev-anilist-${s.anilistId}`;
    evidence.push({
      id: evidenceId, sourceName: 'AniList', url: `https://anilist.co/anime/${s.anilistId}`,
      claim: `${s.name} listed as not yet released${s.start ? `, starting ${partialLabel(s.start)}` : ''}`,
      observedAt: now, confidence: 'SECONDARY', rightsStatus: 'APPROVED',
    });
    added.push({
      id: `${animeId}-al-${s.anilistId}`, animeId, kind: 'TV_BROADCAST', region: 'JP', episode: 1,
      ...(n !== undefined ? { season: n } : { seasonName: s.name }),
      window: windowOf(s.start), status: 'ANNOUNCED', evidenceIds: [evidenceId], lastVerifiedAt: now, updatedAt: now,
    });
  }
  if (added.length === 0) return seed;
  const dateless = (e: ReleaseEvent) => e.animeId === animeId && e.window.precision === 'TBA' && e.season === undefined && !e.id.includes('-al-');
  return { ...seed, events: [...seed.events.filter((e) => !dateless(e)), ...added], evidence: [...seed.evidence, ...evidence] };
}
