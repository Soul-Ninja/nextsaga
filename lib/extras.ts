import { isPosterPath } from './poster';
import { isAnimationStudio } from './studios';
import { isAnime, tmdbGet, tmdbIdentity } from './tmdb';

/**
 * The richer facts a title page shows beyond its release dates: banner art, YouTube trailers, key staff, voice
 * cast, TMDB keywords and recommended anime. All from TMDB (approved; see docs/DATA_SOURCES.md), fetched in one
 * request per title and validated here, because TMDB is an external source.
 */
export interface TitleExtras {
  backdropPath?: string;
  rating?: { average: number; count: number }; // TMDB's user score out of 10 and its number of ratings (combined with AniList's for display)
  trailers: Trailer[]; // YouTube trailers and teasers, best first (official trailer, official teaser, then the rest)
  crew: Array<{ role: string; names: string[] }>;
  cast: Array<{ name: string; character: string; profilePath?: string }>;
  keywords: string[];
  recommendations: GenredTitle[];
  genres: string[]; // every TMDB genre but Animation, to compare with other titles
  seasons: SeasonSummary[]; // TV only, in order, specials (season 0) last
  watch: WatchOptions | null; // in India, the audience the site is for; data from JustWatch via TMDB (credit required)
  // What lib/discovery.ts looks up further: distinctive keywords, main voices, director, studio, and what it adapts.
  themes: Theme[];
  leads: Array<{ id: number; name: string; character: string }>;
  director?: { id: number; name: string };
  creator?: { id: number; name: string }; // of the manga, novel or concept it comes from
  studio?: { id: number; name: string }; // only a company known to animate (lib/studios.ts)
  source?: string; // "manga", "light novel"... from TMDB's "based on" keyword
}

/** A TMDB keyword that says something about the story. */
export interface Theme { id: number; name: string }

/** One streaming or store service, as TMDB's watch-provider data (from JustWatch) lists it. */
export interface WatchProvider { id: number; name: string; logoPath?: string }
/**
 * Where a title can be watched in India: `link` is TMDB's page for it (which links on to each service), and the
 * lists hold subscription or free streaming, renting and buying. Only what JustWatch lists; absence means unknown.
 */
export interface WatchOptions { link: string; stream: WatchProvider[]; rent: WatchProvider[]; buy: WatchProvider[] }

/** A YouTube video to play in the trailer player: its 11-character ID and the name its uploader gave it. */
export interface Trailer { youtubeKey: string; name: string }

/** One season as TMDB lists it on the series. `airDate` is the Japan TV date of its first episode, a date with no time. */
export interface SeasonSummary { number: number; name: string; episodeCount: number; airDate?: string }

/** One season's episodes, from TMDB's season endpoint. */
export interface SeasonDetail {
  number: number;
  name: string;
  overview?: string;
  episodes: Array<{ number: number; name: string; airDate?: string; overview?: string; runtime?: number; stillPath?: string }>;
}

/** Enough to show and link a title that may not be in the upcoming schedule. */
export interface LinkedTitle { id: string; title: string; posterPath?: string; format: 'TV' | 'MOVIE' }

/** A title with its TMDB genres, for judging whether two are the same kind of show. */
export interface GenredTitle extends LinkedTitle { genres: string[] }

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
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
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

const TRAILERS_MAX = 8;
// Lower is better: official trailers, official teasers, other trailers, other teasers.
const trailerRank = (v: Row) => (v.type === 'Trailer' ? 0 : 1) + (v.official === true ? 0 : 2);

/** YouTube trailers and teasers only (no featurettes, clips or other sites), each key checked, best first, no repeats. */
function pickTrailers(videos: unknown): Trailer[] {
  const seen = new Set<string>();
  return rows(row(videos) ? videos.results : undefined)
    .filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && typeof v.key === 'string' && YOUTUBE_KEY.test(v.key))
    .sort((a, b) => trailerRank(a) - trailerRank(b)) // stable: TMDB's own order within a rank
    .filter((v) => !seen.has(v.key as string) && seen.add(v.key as string))
    .slice(0, TRAILERS_MAX)
    .map((v) => ({ youtubeKey: v.key as string, name: text(v.name) ? v.name.trim() : v.type === 'Teaser' ? 'Teaser' : 'Trailer' }));
}

/** Key staff from either shape: TV aggregate credits (`jobs: [{job}]`) or film credits (`job`). */
function pickCrew(credits: unknown): TitleExtras['crew'] {
  const crew = rows(row(credits) ? credits.crew : undefined);
  const jobsOf = (c: Row): string[] => (Array.isArray(c.jobs) ? rows(c.jobs).map((j) => j.job).filter(text) : text(c.job) ? [c.job] : []);
  return ROLES.flatMap(([role, jobs]) => {
    // On a series "Director" can mean one episode, so whoever TMDB names as series director comes before anyone else.
    const wanted = jobs.includes('Series Director') && crew.some((c) => jobsOf(c).includes('Series Director')) ? ['Series Director'] : jobs;
    const names = [...new Set(crew.filter((c) => text(c.name) && jobsOf(c).some((j) => wanted.includes(j))).map((c) => (c.name as string).trim()))].slice(0, 3);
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

/** The series' seasons in order, specials last; a season with no name gets "Season N". */
export function parseSeasons(seasons: unknown): SeasonSummary[] {
  const list = rows(seasons).flatMap((x) => {
    if (!count(x.season_number) || x.season_number > 500) return [];
    const number = x.season_number;
    return [{
      number, name: text(x.name) ? x.name.trim() : number === 0 ? 'Specials' : `Season ${number}`,
      episodeCount: count(x.episode_count) ? x.episode_count : 0, ...(isDate(x.air_date) && { airDate: x.air_date }),
    }];
  });
  const unique = [...new Map(list.map((x) => [x.number, x])).values()];
  return unique.sort((a, b) => (a.number === 0 ? 1 : b.number === 0 ? -1 : a.number - b.number));
}

/** A TMDB season response -> its episodes in order, or null when it is not a usable season. */
export function parseSeason(data: unknown): SeasonDetail | null {
  if (!row(data) || !count(data.season_number)) return null;
  const number = data.season_number;
  const episodes = rows(data.episodes).flatMap((e) => {
    if (!count(e.episode_number) || e.episode_number === 0) return [];
    return [{
      number: e.episode_number, name: text(e.name) ? e.name.trim() : `Episode ${e.episode_number}`,
      ...(isDate(e.air_date) && { airDate: e.air_date }),
      ...(text(e.overview) && { overview: e.overview.trim() }),
      ...(count(e.runtime) && e.runtime > 0 && { runtime: e.runtime }),
      ...(isPosterPath(e.still_path) && { stillPath: e.still_path }),
    }];
  });
  return {
    number, name: text(data.name) ? data.name.trim() : number === 0 ? 'Specials' : `Season ${number}`,
    ...(text(data.overview) && { overview: data.overview.trim() }),
    episodes: [...new Map(episodes.map((e) => [e.number, e])).values()].sort((a, b) => a.number - b.number),
  };
}

/** One request per season. Null when the ID is not a TMDB series or TMDB has no such season. */
export async function fetchSeason(token: string, animeId: string, season: number, fetchImpl: Fetch = fetch): Promise<SeasonDetail | null> {
  const identity = tmdbIdentity(animeId);
  if (!identity || identity.kind !== 'tv' || !count(season) || season > 500) return null;
  try {
    return parseSeason(await tmdbGet<unknown>(`/tv/${identity.id}/season/${season}?language=en-US`, token, fetchImpl));
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('HTTP 404')) return null;
    throw error;
  }
}

const PROVIDERS_MAX = 6;
const providers = (...lists: unknown[]): WatchProvider[] => {
  const seen = new Set<number>();
  return lists.flatMap((l) => rows(l))
    .filter((p) => Number.isSafeInteger(p.provider_id) && text(p.provider_name))
    .sort((a, b) => (Number(a.display_priority) || 99) - (Number(b.display_priority) || 99))
    .filter((p) => !seen.has(p.provider_id as number) && seen.add(p.provider_id as number))
    .slice(0, PROVIDERS_MAX)
    .map((p) => ({ id: p.provider_id as number, name: (p.provider_name as string).trim(), ...(isPosterPath(p.logo_path) && { logoPath: p.logo_path }) }));
};

/** TMDB's watch providers (JustWatch data) for India, or null when none is listed. Never a condition for showing a title. */
export function parseWatch(data: unknown): WatchOptions | null {
  const v = row(data) && row(data.results) ? data.results.IN : undefined;
  if (!row(v) || typeof v.link !== 'string' || !v.link.startsWith('https://www.themoviedb.org/')) return null;
  const options = { link: v.link, stream: providers(v.flatrate, v.free, v.ads), rent: providers(v.rent), buy: providers(v.buy) };
  return options.stream.length + options.rent.length + options.buy.length > 0 ? options : null;
}

// TMDB's genre names by ID, as its title pages spell them; Animation is left out because everything here has it.
const GENRES: Record<number, string> = {
  10759: 'Action & Adventure', 10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics', 10762: 'Kids', 9648: 'Mystery', 35: 'Comedy', 80: 'Crime', 18: 'Drama', 10751: 'Family',
  28: 'Action', 12: 'Adventure', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 10749: 'Romance', 878: 'Science Fiction', 53: 'Thriller', 10752: 'War',
};
/** A list row's genre IDs as names, Animation left out. */
export const genreNames = (ids: unknown) => (Array.isArray(ids) ? ids.flatMap((id) => GENRES[id as number] ?? []) : []);

const THEMES_MAX = 20;
const NOT_A_THEME = /^(anime|japanese animation|sequel|prequel|remake|reboot|spin off|duringcreditsstinger|aftercreditsstinger|based on .*)$/;
// True of a story, but never a reason to suggest it.
const NOT_A_REASON = /abuse|suicide|rape|sexual|incest|self.?harm|gore|torture|nudity|pedophil|molest|ecchi|hentai/;
const named = (v: Row) => Number.isSafeInteger(v.id) && text(v.name);
const keywordRows = (keywords: unknown) => (row(keywords) ? rows(keywords.results ?? keywords.keywords) : []).filter(named)
  .map((k) => ({ id: k.id as number, name: (k.name as string).trim().toLowerCase() }));
// The most specific source wins: a manga keyword often sits beside the novel it came from.
const SOURCES = ['light novel', 'web novel', 'visual novel', 'novel', 'manga', 'webtoon', 'manhwa', 'video game'];

/** What lib/discovery.ts needs to find related anime and write trivia: TMDB IDs rather than display names. */
function pickConnections(d: Row, kind: 'tv' | 'movie'): Pick<TitleExtras, 'themes' | 'leads' | 'director' | 'creator' | 'studio' | 'source'> {
  const credits = kind === 'tv' ? d.aggregate_credits : d.credits;
  const keywords = keywordRows(d.keywords);
  const cast = pickCast(credits);
  const leads = rows(row(credits) ? credits.cast : undefined).filter(named)
    .flatMap((c) => { const role = cast.find((x) => x.name === (c.name as string).trim()); return role ? [{ id: c.id as number, name: role.name, character: role.character }] : []; }).slice(0, 2);
  const crew = pickCrew(credits);
  const person = (role: string) => {
    const name = crew.find((c) => c.role === role)?.names[0];
    const match = rows(row(credits) ? credits.crew : undefined).find((c) => named(c) && (c.name as string).trim() === name);
    return match && { id: match.id as number, name: name! };
  };
  const director = person('Director');
  const creator = person('Original creator');
  const studio = rows(d.production_companies).find((c) => named(c) && isAnimationStudio(c.name as string));
  const source = SOURCES.find((s) => keywords.some((k) => k.name === `based on ${s}`));
  return {
    // "japanese high school" already says "high school": the narrower keyword stands for both.
    themes: keywords.filter((k) => !NOT_A_THEME.test(k.name) && !NOT_A_REASON.test(k.name) && !keywords.some((o) => o !== k && o.name.endsWith(` ${k.name}`))).slice(0, THEMES_MAX), leads,
    ...(director && { director }), ...(creator && { creator }),
    ...(studio && { studio: { id: studio.id as number, name: (studio.name as string).trim() } }),
    ...(source && { source }),
  };
}

/** Parses a TMDB title response fetched with append_to_response=videos,credits|aggregate_credits,keywords,recommendations,watch/providers. */
export function parseExtras(data: unknown, kind: 'tv' | 'movie'): TitleExtras {
  const d = row(data) ? data : {};
  const rated = typeof d.vote_average === 'number' && d.vote_average > 0 && d.vote_average <= 10 && count(d.vote_count) && d.vote_count > 0;
  return {
    ...(isPosterPath(d.backdrop_path) && { backdropPath: d.backdrop_path }),
    ...(rated && { rating: { average: d.vote_average as number, count: d.vote_count as number } }),
    trailers: pickTrailers(d.videos),
    crew: pickCrew(kind === 'tv' ? d.aggregate_credits : d.credits),
    cast: pickCast(kind === 'tv' ? d.aggregate_credits : d.credits),
    keywords: pickKeywords(d.keywords),
    recommendations: rows(row(d.recommendations) ? d.recommendations.results : undefined)
      .flatMap((r) => { const t = linkedTitle(r, kind); return t ? [{ ...t, genres: genreNames(r.genre_ids) }] : []; }).slice(0, LIST_MAX),
    genres: genreNames(rows(d.genres).map((g) => g.id)),
    seasons: kind === 'tv' ? parseSeasons(d.seasons) : [],
    watch: parseWatch(d['watch/providers']),
    ...pickConnections(d, kind),
  };
}

/** Anime and anime films TMDB finds for a name, with a poster, best match first. One request. */
export async function searchTitles(token: string, query: string, fetchImpl: Fetch = fetch): Promise<LinkedTitle[]> {
  const data = await tmdbGet<unknown>(`/search/multi?${new URLSearchParams({ query: query.slice(0, 100), language: 'en-US', include_adult: 'false' })}`, token, fetchImpl);
  if (!row(data) || !Array.isArray(data.results)) throw new Error('Invalid TMDB search response');
  return data.results.flatMap((r) => linkedTitle(r) ?? []).filter((t) => t.posterPath);
}

/** One request per title. Null when the ID is not a TMDB title. */
export async function fetchTitleExtras(token: string, animeId: string, fetchImpl: Fetch = fetch): Promise<TitleExtras | null> {
  const identity = tmdbIdentity(animeId);
  if (!identity) return null;
  const credits = identity.kind === 'tv' ? 'aggregate_credits' : 'credits';
  const data = await tmdbGet<unknown>(`/${identity.kind}/${identity.id}?language=en-US&append_to_response=videos,${credits},keywords,recommendations,watch/providers&include_video_language=en,ja,hi,null`, token, fetchImpl);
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
 * The all-time list: the anime series with the most ratings on TMDB. A rating count only grows, so it is a fair
 * all-time measure of how many people have watched and cared enough to rate. Series only (owner decision 2026-12-09):
 * films reach a much wider general audience on TMDB and filled the list, which is not how anime fans rank. The counts
 * rank the list but are never shown. One request.
 */
export async function fetchAllTime(token: string, fetchImpl: Fetch = fetch): Promise<TrendingTitle[]> {
  const common = 'with_genres=16&with_original_language=ja&include_adult=false&language=en-US&sort_by=vote_count.desc';
  const data = await tmdbGet<unknown>(`/discover/tv?${common}`, token, fetchImpl);
  if (!row(data) || !Array.isArray(data.results)) throw new Error('Invalid TMDB discover response');
  const rated = data.results.flatMap((item: unknown) => {
    const title = linkedTitle(item, 'tv');
    const votes = row(item) && Number.isSafeInteger(item.vote_count) && (item.vote_count as number) >= 0 ? item.vote_count as number : null;
    return title && votes !== null ? [{ title, votes }] : [];
  });
  return rated.sort((a, b) => b.votes - a.votes).slice(0, 10).map(({ title }, i) => ({ ...title, rank: i + 1 }));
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
