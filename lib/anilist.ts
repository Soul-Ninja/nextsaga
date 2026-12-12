import { filmTitles, fold } from './mal';
import { asOpener, firstShown, HOME_ZONE, homeOf, seasonOpener } from './home';
import type { ReleaseEvent, ReleaseWindow, Season, Seed, SourceEvidence } from './types';
import { span } from './universe';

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
  quarter?: { year: number; season: Season }; // AniList's broadcast season, used when the start date has no month
}
/** A score out of 10 and how many ratings it averages. */
export interface Rating { average: number; count: number }
export interface AniListTitle { anilistId: number; characters: Character[]; seasons: AniSeason[]; rating?: Rating }

// AniList answers two levels of nested relations per request (the third comes back empty), so a long series is
// followed with more requests, from the last season reached.
const SEASON_FIELDS = 'id format episodes status season seasonYear startDate { year month day } title { english romaji } trailer { id site } externalLinks { site url }';
const RELATIONS = `relations { edges { relationType node { ${SEASON_FIELDS} relations { edges { relationType node { ${SEASON_FIELDS} } } } } } }`;
// By search text, or by ID when Wikidata links the title (AniList ignores an argument left null).
const QUERY = `query ($q: String, $id: Int) {
  Page(perPage: 5) {
    media(search: $q, id: $id, type: ANIME, isAdult: false) {
      ${SEASON_FIELDS} title { native } meanScore stats { scoreDistribution { amount } }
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
const SEASONS_UPPER: Season[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(row) : []);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/**
 * The characters of the one AniList entry titled exactly like this title (and of the same kind, film or series), or
 * null when none or several match: a wrong title's characters are worse than none. Between a TV series and a web short
 * of the same name the TV one is meant, as TMDB files it. With `anilistId` (from Wikidata)
 * that entry is taken instead of matching titles. Main characters come first.
 */
export function pickCharacters(data: unknown, titles: string[], format: 'TV' | 'MOVIE', anilistId?: number): AniListTitle | null {
  const wanted = new Set(titles.map(fold).filter(Boolean));
  const matches = rows(row(data) && row(data.data) && row(data.data.Page) ? data.data.Page.media : undefined).filter((m) => {
    const t = row(m.title) ? m.title : {};
    return Number.isSafeInteger(m.id) && (m.id as number) > 0 && (format === 'MOVIE') === (m.format === 'MOVIE') &&
      (anilistId !== undefined ? m.id === anilistId : [t.english, t.romaji, t.native].some((x) => text(x) && wanted.has(fold(x))));
  });
  const media = matches.length > 1 ? matches.filter((m) => m.format === 'TV' || m.format === 'TV_SHORT') : matches;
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
  // AniList's plain mean (0–100) over its users' ratings, and how many there are.
  const count = rows(row(m.stats) ? m.stats.scoreDistribution : undefined).reduce((n, d) => n + (Number.isSafeInteger(d.amount) && (d.amount as number) > 0 ? d.amount as number : 0), 0);
  const mean = typeof m.meanScore === 'number' && m.meanScore > 0 && m.meanScore <= 100 ? m.meanScore : null;
  return {
    anilistId: m.id as number, characters: characters.slice(0, CHARACTERS_MAX), seasons: [],
    ...(mean !== null && count > 0 && { rating: { average: mean / 10, count } }),
  };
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

const linked = (m: Row, type: 'SEQUEL' | 'PREQUEL' | 'SOURCE') =>
  rows(row(m.relations) ? m.relations.edges : undefined).filter((e) => e.relationType === type && row(e.node)).map((e) => e.node as Row);
const isSeries = (m: Row) => SERIES_FORMATS.includes(m.format as string);

/**
 * The next step along a series: its sequel that is itself a series (a season), or else a sequel film, OVA or special
 * that AniList puts between two seasons (Season 1 -> OVA -> Season 2), which is walked through but never listed as a
 * season. Spin-offs and side stories are other relation types and never followed.
 */
const sequelOf = (m: Row): { node: Row; season: boolean } | undefined => {
  const sequels = linked(m, 'SEQUEL');
  const series = sequels.find(isSeries);
  if (series) return { node: series, season: true };
  const bridge = sequels[0];
  return bridge ? { node: bridge, season: false } : undefined;
};
const BRIDGES_MAX = 2; // non-series entries in a row before the walk gives up (a film franchise is not a season chain)

/**
 * Follows sequels from `start` through the nested relations it carries. Returns the entries reached and, when the
 * nesting ran out before the series did, the last entry to continue from with another request.
 */
export function walkSequels(start: Row, seen: Set<number>): { entries: Row[]; continueFrom: Row | null } {
  const entries: Row[] = [];
  let m: Row = start;
  let bridges = 0;
  for (;;) {
    if (!('relations' in m)) return { entries, continueFrom: m }; // nesting ran out here
    const step = sequelOf(m);
    if (!step || !Number.isSafeInteger(step.node.id) || seen.has(step.node.id as number)) return { entries, continueFrom: null };
    bridges = step.season ? 0 : bridges + 1;
    if (bridges > BRIDGES_MAX) return { entries, continueFrom: null };
    seen.add(step.node.id as number);
    if (step.season) entries.push(step.node);
    m = step.node;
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

const quarterOf = (m: Row): AniSeason['quarter'] =>
  typeof m.season === 'string' && SEASONS_UPPER.includes(m.season as Season) && Number.isInteger(m.seasonYear) ? { year: m.seasonYear as number, season: m.season as Season } : undefined;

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
      ...(quarterOf(e) && { quarter: quarterOf(e) }),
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
export async function fetchAniList(titles: string[], format: 'TV' | 'MOVIE', fetchImpl: typeof fetch = fetch, anilistId?: number): Promise<AniListTitle | null> {
  const q = titles.find(text)?.slice(0, 100);
  if (!q && anilistId === undefined) return null;
  const data = await post(QUERY, anilistId !== undefined ? { id: anilistId } : { q }, fetchImpl);
  const found = pickCharacters(data, titles, format, anilistId);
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
export function aniSeasonFacts(s: AniSeason, home = 'JP'): string {
  const when = s.start ? partialLabel(s.start) : '';
  const state =
    s.status === 'NOT_YET_RELEASED' ? ['Announced', when].filter(Boolean).join(' · ')
    : s.status === 'CANCELLED' ? 'Cancelled'
    : s.status === 'HIATUS' ? ['On hiatus', when && firstShown(when, true, home)].filter(Boolean).join(' · ')
    : when && firstShown(when, true, home);
  return [s.episodes && s.status !== 'NOT_YET_RELEASED' && `${s.episodes} ${s.episodes === 1 ? 'episode' : 'episodes'}`, state].filter(Boolean).join(' · ');
}

/** The official site of the newest season that has one: a sequel's own site is the one with its news. */
export const officialSite = (seasons: AniSeason[]) => [...seasons].reverse().find((s) => s.officialSite)?.officialSite;

// ---- Announced seasons as releases on a title page.

/** 5 from "Season 5", "5th Season" or "第5期"; undefined for a season known only by name ("Golden Land Arc"). */
export function seasonNumberOf(name: string): number | undefined {
  const m = /^(?:season\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\s+season|第\s*(\d{1,2})\s*期)$/i.exec(name.trim());
  return m ? Number(m[1] ?? m[2] ?? m[3]) : undefined;
}

function windowOf(d: PartialDate | undefined, quarter?: AniSeason['quarter'], home = 'JP'): ReleaseWindow {
  if (d?.day) return { precision: 'DAY', localDate: earliestDay(d), timezone: HOME_ZONE[home] };
  if (d?.month) return { precision: 'MONTH', year: d.year, month: d.month };
  if (quarter && (!d || d.year === quarter.year)) return { precision: 'SEASON', ...quarter };
  return d ? { precision: 'YEAR', year: d.year } : { precision: 'TBA' };
}
// The last day a start date could still be; a "not yet released" season whose date has passed is stale, not upcoming.
const lastDay = (d: PartialDate) => d.day ? earliestDay(d) : `${d.year}-${String(d.month ?? 12).padStart(2, '0')}-31`;

/**
 * Adds the seasons AniList lists as not yet released to this title's releases, at AniList's own precision. A season
 * TMDB or MyAnimeList already announces is left to them: one with that season number or later, or, for a season
 * known only by name, any other new-season premiere. A dateless TMDB "announced" entry is replaced, and a TMDB episode on
 * the day the season starts becomes its premiere (seasonOpener).
 */
export function withAnnouncedSeasons(seed: Seed, animeId: string, seasons: AniSeason[], now = new Date().toISOString()): Seed {
  const home = homeOf(seed.anime.find((a) => a.id === animeId));
  const own = seed.events.filter((e) => e.animeId === animeId);
  const premieres = own.filter((e) => e.episode === 1 && (e.season ?? 1) > 1);
  // The latest dated release TMDB or MyAnimeList already lists: a season starting before it is already tracked there.
  const latest = own.map((e) => span(e.window)?.[0]).filter((d): d is string => !!d).sort().at(-1);
  const added: ReleaseEvent[] = [];
  const evidence: SourceEvidence[] = [];
  const openers = new Map<string, ReleaseEvent>();
  for (const s of seasons) {
    if (s.status !== 'NOT_YET_RELEASED' || (s.start && lastDay(s.start) < now.slice(0, 10))) continue;
    const n = seasonNumberOf(s.name);
    if (n !== undefined ? own.some((e) => (e.season ?? 0) >= n) : premieres.length > 0) continue;
    const window = windowOf(s.start, s.quarter, home);
    const season = n !== undefined ? { season: n } : { seasonName: s.name };
    const opener = n !== 1 && seasonOpener(own.filter((e) => !openers.has(e.id)), window, home);
    if (!opener && s.start && latest && latest.slice(0, 10) >= earliestDay(s.start)) continue;
    const evidenceId = `ev-anilist-${s.anilistId}`;
    evidence.push({
      id: evidenceId, sourceName: 'AniList', url: `https://anilist.co/anime/${s.anilistId}`,
      claim: `${s.name} listed as not yet released${s.start ? `, starting ${partialLabel(s.start)}` : ''}`,
      observedAt: now, confidence: 'SECONDARY', rightsStatus: 'APPROVED',
    });
    if (opener) {
      openers.set(opener.id, asOpener(opener, season, evidenceId));
      continue;
    }
    added.push({
      id: `${animeId}-al-${s.anilistId}`, animeId, kind: 'TV_BROADCAST', region: home, episode: 1,
      ...season, window, status: 'ANNOUNCED', evidenceIds: [evidenceId], lastVerifiedAt: now, updatedAt: now,
    });
  }
  if (added.length === 0 && openers.size === 0) return seed;
  const dateless = (e: ReleaseEvent) => e.animeId === animeId && e.window.precision === 'TBA' && e.season === undefined && !e.id.includes('-al-');
  return { ...seed, events: [...seed.events.filter((e) => !dateless(e)).map((e) => openers.get(e.id) ?? e), ...added], evidence: [...seed.evidence, ...evidence] };
}

// ---- AniList's upcoming list: announced sequels and new series for Horizon and the home page (owner-approved 2026-12-08, 2026-12-12).

const T = 'title { english romaji native }';
const upcomingOf = (page: string, formats: string) => `Page(page: ${page}, perPage: 50) {
    media(type: ANIME, status: NOT_YET_RELEASED, sort: POPULARITY_DESC, isAdult: false, format_in: [${formats}]) {
      id idMal format popularity season seasonYear startDate { year month day } ${T}
      relations { edges { relationType(version: 2) node { type format countryOfOrigin ${T} relations { edges { relationType node { format ${T} } } } } } }
    }
  }`;
const UPCOMING_QUERY = `query ($page: Int, $later: Int) {
  ${upcomingOf('$page', 'TV, TV_SHORT, ONA')}
  later: ${upcomingOf('$later', 'TV, TV_SHORT, ONA')}
  films: ${upcomingOf('$page', 'MOVIE')}
}`;
// shortcut: the 200 most popular upcoming series and 100 films. Three lists share each of the 2 requests per refresh: every
// build process asks once, so more requests could pass AniList's 30 a minute.
const UPCOMING_PAGES = 2;
// "Season 2", "3rd Season", "Part 2", "Cour 2", "Final Season", possibly two ("Season 2 Part 2").
const SUFFIX = /\s*[:\-–]?\s*(?:season\s*\d{1,2}|\d{1,2}(?:st|nd|rd|th)\s+season|(?:part|cour)\s*\d{1,2}|final\s+season)\s*$/i;

/** "Example" and "Season 2 Part 2" from "Example Season 2 Part 2"; the suffix is empty when there is none. */
export function splitSeasonSuffix(title: string): { base: string; suffix: string } {
  let base = title.trim();
  for (let i = 0; i < 2; i++) {
    const m = SUFFIX.exec(base);
    if (!m || m.index === 0) break;
    base = base.slice(0, m.index).trim();
  }
  return { base, suffix: title.trim().slice(base.length).replace(/^[\s:\-–]+/, '').trim() };
}

/** An announced season and the titles its series may go by: its own and its prequels', season suffixes removed. */
export interface AniUpcoming {
  season: AniSeason; ownTitles: string[]; seriesTitles: string[];
  isNew?: true; // a new series, not a sequel
  isFilm?: true; // only ranked and looked up: film dates come from TMDB
  malId?: number; // the same entry on MyAnimeList
  fans?: number; // how many AniList users list it; only used to rank (lib/anticipation.ts)
  manhwa?: true; // AniList links it to a Korean comic as its source
}
const latinTitlesOf = (m: Row) => {
  const t = row(m.title) ? m.title : {};
  return [t.english, t.romaji].filter(text).map((x) => x.trim());
};

const titlesOf = (m: Row) => {
  const t = row(m.title) ? m.title : {};
  return [t.english, t.romaji, t.native].filter(text).map((x) => x.trim());
};
/** The series season before this one, looking through one film, OVA or special in between (as sequelOf does). */
const prequelOf = (m: Row): Row | undefined => {
  const prequels = linked(m, 'PREQUEL');
  return prequels.find(isSeries) ?? prequels.flatMap((bridge) => linked(bridge, 'PREQUEL').filter(isSeries))[0];
};

/** Version 2 of AniList's relation types says which linked work is the source; novels are filed under MANGA too. */
const fromManhwa = (m: Row) => linked(m, 'SOURCE').some((s) => s.type === 'MANGA' && s.format !== 'NOVEL' && s.countryOfOrigin === 'KR');
const positive = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

/** One upcoming entry -> an announced sequel, new series or film, or null (unusable, or "Season 2" of nothing AniList links). */
export function parseUpcoming(m: unknown): AniUpcoming | null {
  if (!row(m) || !Number.isSafeInteger(m.id) || (m.id as number) <= 0) return null;
  const isFilm = m.format === 'MOVIE';
  const prequel = isFilm ? undefined : prequelOf(m);
  const ownTitles = latinTitlesOf(m); // names are shown in English or romaji, never as "第3期"
  if (ownTitles.length === 0 || (!prequel && !isFilm && ownTitles.some((t) => splitSeasonSuffix(t).suffix))) return null;
  const grand = prequel && prequelOf(prequel);
  // Earliest season first: an arc-named sequel's own title is not the series' title, and a TMDB lookup searches with the first.
  const seriesTitles = isFilm ? filmTitles(titlesOf(m)) : [...new Set([...(grand ? titlesOf(grand) : []), ...(prequel ? titlesOf(prequel) : []), ...titlesOf(m)].map((x) => splitSeasonSuffix(x).base))];
  const start = partialDate(m.startDate);
  const q = quarterOf(m);
  return {
    ownTitles, seriesTitles,
    ...(isFilm ? { isFilm: true as const } : !prequel && { isNew: true as const }),
    ...(positive(m.idMal) && { malId: m.idMal }),
    ...(positive(m.popularity) && { fans: m.popularity }),
    ...(fromManhwa(m) && { manhwa: true as const }),
    season: { anilistId: m.id as number, name: '', status: 'NOT_YET_RELEASED', ...(start && { start }), ...(q && { quarter: q }) },
  };
}

/** What to call the sequel next to its series: "Final Season" from "[Example] Final Season", else its suffix, else its title. */
export function sequelName(u: AniUpcoming, seriesTitles: string[]): string {
  for (const own of u.ownTitles) {
    const base = seriesTitles.find((b) => own.toLowerCase().startsWith(b.toLowerCase()) && own.length > b.length);
    if (base) {
      const rest = own.slice(base.length).replace(/^[\s:\-–]+/, '').trim();
      if (rest) return rest;
    }
  }
  return u.ownTitles.map((t) => splitSeasonSuffix(t).suffix).find(Boolean) ?? u.ownTitles[0]!;
}

/** The 200 most popular upcoming series (sequels and new ones) and 100 films on AniList: two requests per refresh. Throws if AniList fails. */
export async function fetchAniListUpcoming(fetchImpl: typeof fetch = fetch): Promise<AniUpcoming[]> {
  const found = new Map<number, AniUpcoming>();
  for (let page = 1; page <= UPCOMING_PAGES; page++) {
    const data = await post(UPCOMING_QUERY, { page, later: page + UPCOMING_PAGES }, fetchImpl);
    const lists = row(data) && row(data.data) ? [data.data.Page, data.data.later, data.data.films] : [];
    for (const m of lists.flatMap((l) => rows(row(l) ? l.media : undefined))) {
      const u = parseUpcoming(m);
      if (u && !found.has(u.season.anilistId)) found.set(u.season.anilistId, u);
    }
  }
  return [...found.values()];
}

/** The one TV title in the seed whose title matches the entry's series, or null; a new series never matches a show that has aired. */
export function seriesFor(seed: Seed, u: AniUpcoming): Seed['anime'][number] | null {
  const wanted = new Set(u.seriesTitles.map(fold).filter(Boolean));
  const hits = seed.anime.filter((a) => a.format !== 'MOVIE' && !(u.isNew && a.aired) && Object.values(a.titles).some((t) => wanted.has(fold(t))));
  return hits.length === 1 ? hits[0]! : null;
}

/** Adds each announced season to its series' releases, as on title pages (TMDB and MyAnimeList keep precedence). */
export function withUpcomingSequels(seed: Seed, upcoming: AniUpcoming[], now = new Date().toISOString()): Seed {
  let out = seed;
  for (const u of upcoming) {
    const anime = u.isFilm ? null : seriesFor(out, u);
    if (!anime) continue;
    // A new series is left alone unless AniList knows more about its start than is already listed.
    const dateless = windowOf(u.season.start, u.season.quarter).precision === 'TBA';
    if (u.isNew && out.events.some((e) => e.animeId === anime.id && (dateless || e.window.precision !== 'TBA'))) continue;
    out = withAnnouncedSeasons(out, anime.id, [{ ...u.season, name: u.isNew ? 'Season 1' : sequelName(u, Object.values(anime.titles)) }], now);
  }
  return out;
}

// shortcut: no score is shown under 20 ratings in all, so a handful of votes never reads as a verdict.
const RATING_MIN = 20;

/** One score out of 10 from several sources, each weighted by how many ratings it has; null under 20 ratings. */
export function combinedRating(...ratings: Array<Rating | undefined>): Rating | null {
  const usable = ratings.filter((r): r is Rating => !!r && r.count > 0 && r.average > 0 && r.average <= 10);
  const count = usable.reduce((n, r) => n + r.count, 0);
  if (count < RATING_MIN) return null;
  return { average: Math.round((usable.reduce((sum, r) => sum + r.average * r.count, 0) / count) * 10) / 10, count };
}
