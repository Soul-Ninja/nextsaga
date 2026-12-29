import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { seed as fictionalSeed } from './seed';
import { emptySnapshot, withHistory } from './history';
import { historyEnabled, readSnapshot } from './historyStore';
import { fetchMalShows, fetchMalUpcoming, fold, withBroadcastTimes, withUpcomingSeasons } from './mal';
import { fetchTmdbSeed, fetchTmdbTitle, findTmdbTitle, inBatches, searchTmdb, tmdbIdentity, type CatalogSearch, type Lookup } from './tmdb';
import { searchAnime } from './search';
import { fetchAllTime, fetchCatalogCount, fetchSeason, fetchTitleExtras, fetchTrending, searchTitles, type LinkedTitle, type SeasonDetail, type TitleExtras, type TrendingTitle } from './extras';
import { fetchAniList, fetchAniListUpcoming, withUpcomingSequels, type AniListTitle, type AniUpcoming } from './anilist';
import { withAnticipation } from './anticipation';
import type { Anime, Seed } from './types';
import { shared } from './http';
import { fetchPerson, fetchStudioTitles, fetchTheme, kindOf, rankSimilar, titleTrivia, type PersonWork, type SimilarTitle, type TriviaItem } from './discovery';
import { fetchAnn, isMeant, linkNews, mergeNews, releaseNews, titleGuesses, type NewsItem } from './news';
import { EDITORIAL } from './newsEditorial';
import { titleOf } from './universe';
import { playable } from './youtube';
import { fetchWikidataLinks, type WikidataLink } from './wikidata';

/**
 * The data every page renders: live TMDB data when TMDB_TOKEN is set (server only, never sent to browsers),
 * otherwise the labelled fictional sample. Cached per request; TMDB responses are cached for 6 hours.
 */
// Requests every page needs are shared within the process for this long (`shared`), so a build or a burst of visitors
// sends each once instead of once per page; freshness still comes from the 6-hour data cache underneath.
const BURST_MS = 10 * 60_000;
const WEEK = 7 * 24 * 3600;

/**
 * Keeps a source's last good list (for 6 hours unless it moves faster). A failed or empty refresh throws inside the data cache, so Next keeps
 * serving the previous list instead of storing nothing: one bad MAL or AniList response cannot erase their dates.
 */
const lastGood = <T,>(fetchList: () => Promise<T[]>, key: string, revalidate = 6 * 3600) => shared(unstable_cache(async () => {
  const list = await fetchList();
  if (list.length === 0) throw new Error(`${key}: empty response, keeping the last good copy`);
  return list;
}, [key], { revalidate }), BURST_MS, BURST_MS);

// MAL adds expected times and announced titles' dates; if it is missing or down, TMDB data is shown unchanged.
const malShows = lastGood(() => fetchMalShows(process.env.MAL_CLIENT_ID!), 'mal-shows-v1');
const malUpcoming = lastGood(() => fetchMalUpcoming(process.env.MAL_CLIENT_ID!), 'mal-upcoming-v2');
const malData = cache(async () => {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) return null;
  const [shows, upcoming] = await Promise.all([
    malShows().catch((error) => { console.warn('MAL: broadcast times skipped:', String(error)); return []; }),
    malUpcoming().catch((error) => { console.warn('MAL: upcoming list skipped:', String(error)); return []; }),
  ]);
  // AniList links sequels to their series, so it also says which unnumbered MAL entries ("… Golden Land Arc") are not new series.
  const sequels = new Set((await aniListUpcoming()).flatMap((u) => (u.isNew || u.isFilm ? [] : u.malId ?? [])));
  return { shows, upcoming: upcoming.map((u) => (u.season === 1 && sequels.has(u.id) ? { ...u, season: 0 } : u)) };
});
const withMal = async (seed: Seed): Promise<Seed> => {
  const mal = await malData();
  return mal ? withUpcomingSeasons(withBroadcastTimes(seed, mal.shows), mal.upcoming) : seed;
};

// AniList's 200 most popular upcoming series and 100 films (owner-approved 2026-12-08, widened 2026-12-12); none if AniList is down.
const sharedAniListUpcoming = lastGood(() => fetchAniListUpcoming(), 'anilist-upcoming-v3');
const aniListUpcoming = cache(async (): Promise<AniUpcoming[]> =>
  sharedAniListUpcoming().catch((error) => { console.warn('AniList: upcoming list skipped:', String(error)); return []; }));
/** MAL broadcast times and announced seasons, then AniList's: every page that shows a title's releases goes through this, so they agree. */
const withSequels = async (seed: Seed): Promise<Seed> => withUpcomingSequels(await withMal(seed), await aniListUpcoming());

// shortcut: of each kind (sequels, new series, films) and source, only the 80 most listed ones missing from the feed are
// looked up (1-3 TMDB calls each); raise if fans miss titles.
const LOOKUPS = 80;
/** Brings in titles MAL or AniList lists as upcoming but TMDB's upcoming feed misses (no date on TMDB yet). */
async function withMissingTitles(seed: Seed, token: string): Promise<Seed> {
  const [mal, anilist] = await Promise.all([malData(), aniListUpcoming()]);
  const keys = (l: Lookup) => l.titles.map((t) => `${l.kind} ${l.unreleased} ${fold(t)}`);
  // A show that has aired is already here as a sequel's series, but not as the new series of the same name.
  const seen = new Set(seed.anime.flatMap((a) => [false, true].filter((unreleased) => !(unreleased && a.aired))
    .flatMap((unreleased) => keys({ titles: Object.values(a.titles), kind: a.format === 'MOVIE' ? 'movie' : 'tv', unreleased }))));
  const missing = (list: Lookup[]) => list.filter((l) => {
    const known = keys(l).some((k) => seen.has(k));
    keys(l).forEach((k) => seen.add(k)); // the other site usually lists it too
    return !known;
  }).slice(0, LOOKUPS);
  const upcoming = mal?.upcoming ?? [];
  const lookups = [
    ...missing(upcoming.filter((u) => u.season > 1).map((u) => ({ titles: u.titles, kind: 'tv', unreleased: false }))),
    ...missing(anilist.filter((u) => !u.isNew && !u.isFilm).map((u) => ({ titles: u.seriesTitles, kind: 'tv', unreleased: false }))),
    ...missing(upcoming.filter((u) => u.format === 'TV' && u.season === 1).map((u) => ({ titles: u.titles, kind: 'tv', unreleased: true }))),
    ...missing(anilist.filter((u) => u.isNew).map((u) => ({ titles: u.seriesTitles, kind: 'tv', unreleased: true }))),
    ...missing(upcoming.filter((u) => u.format === 'MOVIE').map((u) => ({ titles: u.titles, kind: 'movie', unreleased: true }))),
    ...missing(anilist.filter((u) => u.isFilm).map((u) => ({ titles: u.seriesTitles, kind: 'movie', unreleased: true }))),
  ];
  if (lookups.length === 0) return seed;
  const found = (await inBatches(lookups, 8, (l) => findTmdbTitle(token, l))).filter((s): s is Seed => s !== null);
  const ids = new Set(seed.anime.map((a) => a.id));
  const anime = found.flatMap((s) => s.anime).filter((a) => !ids.has(a.id) && ids.add(a.id));
  const added = new Set(anime.map((a) => a.id));
  const evidenceIds = new Set(seed.evidence.map((e) => e.id));
  return {
    ...seed,
    anime: [...seed.anime, ...anime],
    events: [...seed.events, ...found.flatMap((s) => s.events).filter((e) => added.has(e.animeId))],
    evidence: [...seed.evidence, ...found.flatMap((s) => s.evidence).filter((e) => !evidenceIds.has(e.id) && evidenceIds.add(e.id))],
  };
}

// Recorded date changes, written by the cron route. Read at most once per 6 hours so visitors never touch Blob
// (going over Blob's Hobby limits blocks it for 30 days); any Blob problem just means no history is shown.
const storedHistory = unstable_cache(async () => {
  if (!historyEnabled()) return emptySnapshot();
  try {
    return (await readSnapshot()).snapshot;
  } catch (error) {
    console.warn('History: could not read stored date changes:', String(error));
    return emptySnapshot();
  }
}, ['release-history-v1'], { revalidate: 6 * 3600 });

// One fixed cache key for the whole live schedule. If a refresh throws, Next.js keeps serving the last good copy
// ("the last successfully generated data will continue to be served"), so an outage never blanks the site.
// The token is read inside, not passed in: arguments become part of the stored cache key.
const liveSeed = unstable_cache(
  async () => {
    const tmdb = await withMissingTitles(await fetchTmdbSeed(process.env.TMDB_TOKEN!), process.env.TMDB_TOKEN!);
    // MAL first, so AniList adds only the seasons TMDB and MAL do not already announce.
    const full = withAnticipation(await withSequels(tmdb), (await malData())?.upcoming ?? [], await aniListUpcoming());
    return withHistory(full, await storedHistory());
  },
  // Bump the version whenever the stored shape changes, or the old copy keeps being served for up to 6 hours.
  ['live-seed-v14'], // v14: new seasons TMDB counts as later episodes; v13: Korean and Chinese manhwa adaptations; v12: AniList's top 200; v11: new series and films, how awaited each title is, manhwa adaptations
  { revalidate: 6 * 3600 },
);

// Pages rendering at the same time share one read of the schedule (a cold one is ~150 TMDB requests); a failed read is
// retried after 10 seconds.
const sharedLiveSeed = shared(() => liveSeed(), 60_000, 10_000);

export const loadSeed = cache(async (): Promise<Seed> => {
  const token = process.env.TMDB_TOKEN;
  if (!token) return fictionalSeed;
  try {
    return await sharedLiveSeed();
  } catch (error) {
    // A production build must not ship an empty site: fail it loudly instead.
    if (process.env.NEXT_PHASE === 'phase-production-build') throw error;
    // shortcut: reached only when no good copy has ever been cached; the notice page may then stay until the next refresh.
    return { fictional: false, unavailable: true, anime: [], events: [], evidence: [] };
  }
});

const ann = lastGood(() => fetchAnn(), 'ann-news-v1', 3600); // one request an hour, however many people read the news
// The copy for stored pages (home, My Universe), kept 6 hours: a page is rebuilt as often as its shortest-lived data, and each
// rebuild stores about 1 MB on Vercel. Only the feed is wrapped: a cache inside another is skipped, which would repeat every lookup below.
const slowAnn = lastGood(() => ann(), 'ann-6h-v1');
const NEWS_DAYS = 10;

// The anime a headline names, for its poster. Each name is looked up once a week, so an hour's new stories cost a few requests.
const cachedSearch = unstable_cache((query: string) => searchTitles(process.env.TMDB_TOKEN!, query), ['headline-title-v1'], { revalidate: WEEK });
/** Only a title the headline really contains: TMDB's search also returns loose matches, and a wrong poster is worse than none. */
async function titleInHeadline(headline: string): Promise<Pick<LinkedTitle, 'id' | 'posterPath'> | null> {
  for (const guess of titleGuesses(headline)) {
    const hit = (await cachedSearch(guess).catch(() => [])).find((t) => isMeant(headline, guess, t.title));
    if (hit) return { id: hit.id, posterPath: hit.posterPath };
  }
  return null;
}

/** Every current story, newest first: the newsfeed, changes in the release data and hand-added ones. The feed failing costs only its own. `hourly` is for the News page, which Vercel does not store. */
export const loadNews = cache(async (hourly = false): Promise<NewsItem[]> => {
  const seed = await loadSeed();
  if (seed.fictional) return mergeNews(releaseNews(seed)); // sample data, labelled as such on every page
  const feed = await (hourly ? ann : slowAnn)().catch(async (error) => { console.warn('News: feed skipped, retrying within the hour:', String(error)); await retryPageSoon(); return []; });
  const since = new Date(Date.now() - NEWS_DAYS * 86_400_000).toISOString();
  // The trending and all-time lists are loaded for the home page anyway; they add posters for shows with nothing scheduled.
  const famous = (await Promise.all([loadTrending(), loadAllTime()])).flat().map((t): Anime => ({ id: t.id, slug: t.id, titles: { en: t.title }, ...(t.posterPath && { posterPath: t.posterPath }) }));
  const known = new Set(seed.anime.map((a) => a.id));
  const linked = linkNews([...feed, ...EDITORIAL], [...seed.anime, ...famous.filter((a) => !known.has(a.id))]);
  const illustrated = (await inBatches(linked, 8, async (n) => {
    const hit = n.posterPath ? null : await titleInHeadline(n.title);
    return hit ? { ...n, animeIds: [...(n.animeIds ?? []), hit.id], posterPath: hit.posterPath } : n;
  })).map((n, i) => n ?? linked[i]!);
  return mergeNews(illustrated, releaseNews(seed)).filter((n) => n.publishedAt >= since || EDITORIAL.some((e) => e.id === n.id));
});

export async function loadSearch(query: string, page: number): Promise<CatalogSearch> {
  const token = process.env.TMDB_TOKEN;
  if (token) {
    const result = await searchTmdb(token, query, page);
    return { ...result, seed: await withSequels(result.seed) };
  }
  return { seed: { ...fictionalSeed, anime: searchAnime(fictionalSeed, query) }, page: 1, hasMore: false };
}

const cachedTitle = unstable_cache(
  async (slug: string) => fetchTmdbTitle(process.env.TMDB_TOKEN!, slug),
  ['tmdb-title-v1'],
  { revalidate: 6 * 3600 },
);

/**
 * A single title's seed: from TMDB (and MAL/AniList sequels + recorded history) when `slug` is a TMDB identity,
 * or from the shared upcoming schedule otherwise. Throws when TMDB is unavailable so error pages are never cached.
 */
export const loadAnimeSeed = cache(async (slug: string): Promise<Seed | null> => {
  const token = process.env.TMDB_TOKEN;
  if (token && tmdbIdentity(slug)) {
    const seed = await cachedTitle(slug);
    return seed && withHistory(await withSequels(seed), await storedHistory());
  }
  const seed = await loadSeed();
  if (seed.unavailable) throw new Error('TMDB is unavailable');
  return seed.anime.some((a) => a.slug === slug) ? seed : null;
});

// ---- Extras: banner, trailer, staff, cast, keywords, recommendations, trending, catalog size.
// Each is optional: if TMDB is slow or down the pages render exactly as before, without the extra sections.

const cachedExtras = unstable_cache(async (animeId: string) => {
  const extras = await fetchTitleExtras(process.env.TMDB_TOKEN!, animeId);
  return extras && { ...extras, trailers: await playable(extras.trailers, (t) => t.youtubeKey) };
}, ['title-extras-v11'], { revalidate: 6 * 3600 }); // v11: playable trailers, India's services, themes, people and studio

export async function loadTitleExtras(animeId: string): Promise<TitleExtras | null> {
  if (!process.env.TMDB_TOKEN) return null;
  try {
    return await cachedExtras(animeId);
  } catch (error) {
    console.warn('TMDB: title extras skipped, retrying within the hour:', animeId, String(error));
    await retryPageSoon(); // or the page would stay without its trailers, cast and suggestions for hours
    return null;
  }
}

// Similar anime and trivia look up keywords, people and studios that many titles share, and that rarely change: each is
// kept for a week and fetched once per process burst, so a page costs about a dozen requests a week, not per refresh.
const cachedTheme = unstable_cache((kind: 'tv' | 'movie', id: number, name: string) => fetchTheme(process.env.TMDB_TOKEN!, kind, { id, name }), ['theme-v2'], { revalidate: WEEK });
const cachedPerson = unstable_cache((id: number) => fetchPerson(process.env.TMDB_TOKEN!, id), ['person-v3'], { revalidate: WEEK });
const cachedStudio = unstable_cache((kind: 'tv' | 'movie', id: number) => fetchStudioTitles(process.env.TMDB_TOKEN!, kind, id), ['studio-v3'], { revalidate: WEEK });
const inFlight = new Map<string, Promise<unknown>>();
/** One lookup for everyone asking at the same time; null when it fails, so one bad lookup costs one line, not the page. */
function once<T>(key: string, fn: () => Promise<T>): Promise<T | null> {
  const running = (inFlight.get(key) ?? fn().finally(() => inFlight.delete(key))) as Promise<T>;
  inFlight.set(key, running);
  return running.catch(async (error) => {
    console.warn('TMDB: discovery lookup skipped, retrying within the hour:', key, String(error));
    await retryPageSoon();
    return null;
  });
}

export interface Discovery { similar: SimilarTitle[]; trivia: TriviaItem[] }

/** Anime that share this title's themes, and trivia about it. Empty without live data. */
export async function loadDiscovery(anime: Anime, extras: TitleExtras | null): Promise<Discovery> {
  const kind = kindOf(anime.id);
  if (!extras || !kind) return { similar: [], trivia: [] };
  const title = titleOf(anime);
  const { studio, creator } = extras;
  const ids = [...new Set([...extras.leads.map((l) => l.id), ...[extras.director, creator].flatMap((p) => p?.id ?? [])])];
  const [themes, people, studioTitles] = await Promise.all([
    Promise.all(extras.themes.map((t) => once(`theme-${kind}-${t.id}`, () => cachedTheme(kind, t.id, t.name)))),
    Promise.all(ids.map(async (id) => [id, await once(`person-${id}`, () => cachedPerson(id))] as const)),
    studio ? once(`studio-${kind}-${studio.id}`, () => cachedStudio(kind, studio.id)) : null,
  ]);
  const known = new Map(people.filter((p): p is readonly [number, PersonWork] => p[1] !== null));
  const similar = rankSimilar({
    self: { id: anime.id, titles: Object.values(anime.titles), genres: extras.genres }, themes: themes.filter((t) => t !== null), recommended: extras.recommendations,
    ...(creator && { creator: { name: creator.name, titles: known.get(creator.id)?.created ?? [] } }),
    ...(studio && { studio: { name: studio.name, titles: studioTitles ?? [] } }),
  });
  return { similar, trivia: titleTrivia({ animeId: anime.id, title, extras, people: known, studioTitles: (studioTitles ?? []).map((t) => t.title) }) };
}

const cachedSeason = unstable_cache(
  async (animeId: string, season: number) => ({ season: await fetchSeason(process.env.TMDB_TOKEN!, animeId, season), checkedAt: new Date().toISOString() }),
  ['season-v2'], { revalidate: 6 * 3600 }, // v2: episode stills
);

/** One season's episodes and when they were fetched; null with fictional data or no such season. Throws if TMDB fails. */
export async function loadSeason(animeId: string, season: number): Promise<{ season: SeasonDetail; checkedAt: string } | null> {
  if (!process.env.TMDB_TOKEN) return null;
  const result = await cachedSeason(animeId, season);
  return result.season ? { season: result.season, checkedAt: result.checkedAt } : null;
}

const cachedAniList = unstable_cache(
  async (titles: string[], format: 'TV' | 'MOVIE', anilistId?: number) => {
    const title = await fetchAniList(titles, format, fetch, anilistId);
    if (!title) return null;
    const ok = new Set(await playable(title.seasons.flatMap((s) => s.trailer ?? []), (key) => key));
    return { ...title, seasons: title.seasons.map(({ trailer, ...s }) => ({ ...s, ...(trailer && ok.has(trailer) && { trailer }) })) };
  },
  ['anilist-v9'], { revalidate: 6 * 3600 }, // v9: a TV series wins over a web short of the same name
);

// Wikidata's TMDB -> AniList ID and official-site table: one request a day; none (title matching only) if it fails.
const cachedWikidata = shared(unstable_cache(() => fetchWikidataLinks(), ['wikidata-v1'], { revalidate: 24 * 3600 }), BURST_MS);
/** What Wikidata links to this title, or nothing when it has no entry or is unavailable. */
export async function loadWikidata(anime: Anime): Promise<WikidataLink> {
  if (!process.env.TMDB_TOKEN) return {};
  try {
    return (await cachedWikidata())[anime.id] ?? {};
  } catch (error) {
    console.warn('Wikidata: links skipped:', String(error));
    return {};
  }
}

// A page that rendered with a gap (no AniList, or no TMDB extras) calls this to be rebuilt sooner: a cached value with a short
// life lowers the whole page's refresh time (Next's ISR takes the shortest). An hour, not 10 minutes: every rebuild of a
// title page is about 1 MB stored on Vercel, and while AniList is rate-limited most pages have that gap.
const quickRetry = unstable_cache(async () => true, ['page-retry'], { revalidate: 3600 });
const retryPageSoon = async () => { await quickRetry(); };

let aniListBackoffUntil = 0;

/**
 * A title's characters and seasons from AniList, or null with fictional data. Title pages are made one at a time as they
 * are visited, which keeps within AniList's 30 requests a minute; one turned away is rebuilt within the hour.
 */
export async function loadAniList(anime: Anime): Promise<AniListTitle | null> {
  if (!process.env.TMDB_TOKEN) return null;
  if (Date.now() < aniListBackoffUntil) {
    await retryPageSoon();
    return null;
  }
  try {
    const { anilistId } = await loadWikidata(anime);
    return await cachedAniList(Object.values(anime.titles), anime.format === 'MOVIE' ? 'MOVIE' : 'TV', anilistId);
  } catch (error) {
    aniListBackoffUntil = Date.now() + 60_000;
    console.warn('AniList: characters and seasons skipped, retrying within the hour:', anime.id, String(error));
    await retryPageSoon();
    return null;
  }
}

const cachedTrending = shared(unstable_cache(async () => fetchTrending(process.env.TMDB_TOKEN!), ['trending-v1'], { revalidate: 6 * 3600 }), BURST_MS);
// All-time standings move slowly, so they are read once a day.
const cachedAllTime = shared(unstable_cache(async () => fetchAllTime(process.env.TMDB_TOKEN!), ['all-time-v2'], { revalidate: 24 * 3600 }), BURST_MS);

/** The ten anime with the most ratings on TMDB, for the Top 10's "All time" view; empty when unavailable. */
export const loadAllTime = cache(async (): Promise<TrendingTitle[]> => {
  if (!process.env.TMDB_TOKEN) return [];
  try {
    return await cachedAllTime();
  } catch (error) {
    console.warn('TMDB: all-time list skipped:', String(error));
    return [];
  }
});

export const loadTrending = cache(async (): Promise<TrendingTitle[]> => {
  if (!process.env.TMDB_TOKEN) return [];
  try {
    return await cachedTrending();
  } catch (error) {
    console.warn('TMDB: trending skipped:', String(error));
    return [];
  }
});

const cachedCatalogCount = shared(unstable_cache(async () => fetchCatalogCount(process.env.TMDB_TOKEN!), ['catalog-count-v1'], { revalidate: 24 * 3600 }), BURST_MS);

/** How many anime search covers, or null with fictional data or when TMDB is unavailable. */
export const loadCatalogCount = cache(async (): Promise<number | null> => {
  if (!process.env.TMDB_TOKEN) return null;
  try {
    return await cachedCatalogCount();
  } catch (error) {
    console.warn('TMDB: catalog count skipped:', String(error));
    return null;
  }
});
