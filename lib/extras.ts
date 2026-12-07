import { isPosterPath } from './poster';
import { isAnime, tmdbGet, tmdbIdentity } from './tmdb';

/**
 * The richer facts a title page shows beyond its release dates: banner art, the official trailer, key staff, voice
 * cast, TMDB keywords and recommended anime. All from TMDB (approved; see docs/DATA_SOURCES.md), fetched in one
 * request per title and validated here, because TMDB is an external source.
 */
export interface TitleExtras {
  backdropPath?: string;
  trailer?: { youtubeKey: string; name: string };
  crew: Array<{ role: string; names: string[] }>;
  cast: Array<{ name: string; character: string; profilePath?: string }>;
  keywords: string[];
  recommendations: LinkedTitle[];
}

/** Enough to show and link a title that may not be in the upcoming schedule. */
export interface LinkedTitle { id: string; title: string; posterPath?: string; format: 'TV' | 'MOVIE' }

/** A title on TMDB's weekly trending list, ranked among anime only. */
export interface TrendingTitle extends LinkedTitle { rank: number }

type Fetch = typeof fetch;
type Row = Record<string, unknown>;

const row = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(row) : []);
const YOUTUBE_KEY = /^[A-Za-z0-9_-]{11}$/;

// Key staff, in the order fans look for them. TMDB uses "Director" for films and "Series Director" for TV.
const ROLES: Array<[label: string, jobs: string[]]> = [
  ['Director', ['Director', 'Series Director']],
  ['Series composition', ['Series Composition']],
  ['Original creator', ['Original Story', 'Original Concept', 'Comic Book', 'Novel']],
  ['Character design', ['Character Designer']],
  ['Music', ['Original Music Composer', 'Music']],
];
const CAST_MAX = 12;
const KEYWORDS_MAX = 12;
const LIST_MAX = 12;
const GENERIC_KEYWORDS = new Set(['anime', 'based on manga', 'japanese animation']);

/** A title from a TMDB list row, or null when it is not anime (the same scope as the rest of the site). */
export function linkedTitle(item: unknown, kind?: 'tv' | 'movie'): LinkedTitle | null {
  if (!isAnime(item) || !Number.isSafeInteger(item.id) || (item.id as number) <= 0) return null;
  const k = kind ?? (item.media_type === 'tv' || item.media_type === 'movie' ? item.media_type : null);
  if (!k) return null;
  const title = k === 'tv' ? item.name : item.title;
  if (!text(title)) return null;
  return { id: `tmdb-${k}-${item.id}`, title: title.trim(), format: k === 'tv' ? 'TV' : 'MOVIE', ...(isPosterPath(item.poster_path) && { posterPath: item.poster_path }) };
}

/** The official YouTube trailer if there is one, else an official teaser, else any YouTube trailer. */
function pickTrailer(videos: unknown): TitleExtras['trailer'] {
  const list = rows(row(videos) ? videos.results : undefined).filter((v) => v.site === 'YouTube' && typeof v.key === 'string' && YOUTUBE_KEY.test(v.key));
  const best = list.find((v) => v.type === 'Trailer' && v.official === true)
    ?? list.find((v) => v.type === 'Teaser' && v.official === true)
    ?? list.find((v) => v.type === 'Trailer');
  return best ? { youtubeKey: best.key as string, name: text(best.name) ? best.name.trim() : 'Trailer' } : undefined;
}

/** Key staff from either shape: TV aggregate credits (`jobs: [{job}]`) or film credits (`job`). */
function pickCrew(credits: unknown): TitleExtras['crew'] {
  const crew = rows(row(credits) ? credits.crew : undefined);
  const jobsOf = (c: Row): string[] => (Array.isArray(c.jobs) ? rows(c.jobs).map((j) => j.job).filter(text) : text(c.job) ? [c.job] : []);
  return ROLES.flatMap(([role, jobs]) => {
    const names = [...new Set(crew.filter((c) => text(c.name) && jobsOf(c).some((j) => jobs.includes(j))).map((c) => (c.name as string).trim()))].slice(0, 3);
    return names.length > 0 ? [{ role, names }] : [];
  });
}

/** Voice cast in TMDB's billing order, with the character each actor plays. */
function pickCast(credits: unknown): TitleExtras['cast'] {
  return rows(row(credits) ? credits.cast : undefined).flatMap((c) => {
    const role = Array.isArray(c.roles) ? rows(c.roles)[0]?.character : c.character;
    if (!text(c.name) || !text(role)) return [];
    const character = role.replace(/\s*\((?:voice|uncredited)\)\s*/gi, ' ').trim();
    return character ? [{ name: c.name.trim(), character, ...(isPosterPath(c.profile_path) && { profilePath: c.profile_path }) }] : [];
  }).slice(0, CAST_MAX);
}

function pickKeywords(keywords: unknown): string[] {
  const list = row(keywords) ? rows(keywords.results ?? keywords.keywords) : [];
  return [...new Set(list.map((k) => k.name).filter(text).map((k) => k.trim().toLowerCase()))]
    .filter((k) => !GENERIC_KEYWORDS.has(k)).slice(0, KEYWORDS_MAX);
}

/** Parses a TMDB title response fetched with append_to_response=videos,credits|aggregate_credits,keywords,recommendations. */
export function parseExtras(data: unknown, kind: 'tv' | 'movie'): TitleExtras {
  const d = row(data) ? data : {};
  return {
    ...(isPosterPath(d.backdrop_path) && { backdropPath: d.backdrop_path }),
    ...(pickTrailer(d.videos) && { trailer: pickTrailer(d.videos) }),
    crew: pickCrew(kind === 'tv' ? d.aggregate_credits : d.credits),
    cast: pickCast(kind === 'tv' ? d.aggregate_credits : d.credits),
    keywords: pickKeywords(d.keywords),
    recommendations: rows(row(d.recommendations) ? d.recommendations.results : undefined)
      .flatMap((r) => linkedTitle(r, kind) ?? []).slice(0, LIST_MAX),
  };
}

/** One request per title. Null when the ID is not a TMDB title. */
export async function fetchTitleExtras(token: string, animeId: string, fetchImpl: Fetch = fetch): Promise<TitleExtras | null> {
  const identity = tmdbIdentity(animeId);
  if (!identity) return null;
  const credits = identity.kind === 'tv' ? 'aggregate_credits' : 'credits';
  const data = await tmdbGet<unknown>(`/${identity.kind}/${identity.id}?language=en-US&append_to_response=videos,${credits},keywords,recommendations`, token, fetchImpl);
  return parseExtras(data, identity.kind);
}

// The weekly list is mostly non-anime, so it is read page by page until enough anime turn up, within a fixed cap.
// It keeps 20 so title pages can show a rank beyond the home page's Top 10.
const TRENDING_WANT = 20;
const TRENDING_MAX_PAGES = 15;

/** TMDB's combined (TV and film) weekly trending list, filtered to anime and ranked in its own order. */
export async function fetchTrending(token: string, fetchImpl: Fetch = fetch): Promise<TrendingTitle[]> {
  const want = TRENDING_WANT;
  const found = new Map<string, LinkedTitle>();
  for (let page = 1; page <= TRENDING_MAX_PAGES && found.size < want; page++) {
    const data = await tmdbGet<unknown>(`/trending/all/week?language=en-US&page=${page}`, token, fetchImpl);
    if (!row(data) || !Array.isArray(data.results)) throw new Error('Invalid TMDB trending response');
    for (const item of data.results) {
      const title = linkedTitle(item);
      if (title && !found.has(title.id)) found.set(title.id, title);
    }
    if (typeof data.total_pages === 'number' && page >= data.total_pages) break;
  }
  return [...found.values()].slice(0, want).map((t, i) => ({ ...t, rank: i + 1 }));
}

/**
 * The all-time list: anime with the most ratings on TMDB, series and films together. A rating count only grows, so it
 * is a fair all-time measure of how many people have watched and cared enough to rate. The counts rank the list but
 * are never shown. Two requests (TV and film), merged by count.
 */
export async function fetchAllTime(token: string, fetchImpl: Fetch = fetch): Promise<TrendingTitle[]> {
  const common = 'with_genres=16&with_original_language=ja&include_adult=false&language=en-US&sort_by=vote_count.desc';
  const lists = await Promise.all((['tv', 'movie'] as const).map(async (kind) => {
    const data = await tmdbGet<unknown>(`/discover/${kind}?${common}`, token, fetchImpl);
    if (!row(data) || !Array.isArray(data.results)) throw new Error('Invalid TMDB discover response');
    return data.results.flatMap((item: unknown) => {
      const title = linkedTitle(item, kind);
      const votes = row(item) && Number.isSafeInteger(item.vote_count) && (item.vote_count as number) >= 0 ? item.vote_count as number : null;
      return title && votes !== null ? [{ title, votes }] : [];
    });
  }));
  return lists.flat().sort((a, b) => b.votes - a.votes).slice(0, 10).map(({ title }, i) => ({ ...title, rank: i + 1 }));
}

/** How many anime (Japanese-language animation, TV and film) TMDB lists: the scope the site search covers. */
export async function fetchCatalogCount(token: string, fetchImpl: Fetch = fetch): Promise<number> {
  const common = 'with_genres=16&with_original_language=ja&include_adult=false&language=en-US';
  const totals = await Promise.all(['tv', 'movie'].map(async (kind) => {
    const data = await tmdbGet<unknown>(`/discover/${kind}?${common}`, token, fetchImpl);
    if (!row(data) || !Number.isSafeInteger(data.total_results) || (data.total_results as number) < 0) throw new Error('Invalid TMDB discover total');
    return data.total_results as number;
  }));
  return totals[0]! + totals[1]!;
}

/** "11,000+" (rounded down, so never an overclaim); exact below a thousand. */
export function catalogLabel(count: number): string {
  if (count < 1000) return String(count);
  return `${(Math.floor(count / 1000) * 1000).toLocaleString('en-US')}+`;
}
