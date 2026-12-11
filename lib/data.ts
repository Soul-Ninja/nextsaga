import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { seed as fictionalSeed } from './seed';
import { emptySnapshot, withHistory } from './history';
import { historyEnabled, readSnapshot } from './historyStore';
import { fetchMalShows, fetchMalUpcoming, fold, withBroadcastTimes, withUpcomingSeasons } from './mal';
import { fetchTmdbSeed, fetchTmdbTitle, findTmdbSeries, inBatches, searchTmdb, tmdbIdentity, type CatalogSearch } from './tmdb';
import { searchAnime } from './search';
import { fetchAllTime, fetchCatalogCount, fetchSeason, fetchTitleExtras, fetchTrending, type SeasonDetail, type TitleExtras, type TrendingTitle } from './extras';
import { fetchAniList, fetchAniListUpcoming, withUpcomingSequels, type AniListTitle, type AniUpcoming } from './anilist';
import type { Anime, Seed } from './types';
import { shared } from './http';
import { fetchWikidataLinks, type WikidataLink } from './wikidata';

/**
 * The data every page renders: live TMDB data when TMDB_TOKEN is set (server only, never sent to browsers),
 * otherwise the labelled fictional sample. Cached per request; TMDB responses are cached for 6 hours.
 */
// Requests every page needs are shared within the process for this long (`shared`), so a build or a burst of visitors
// sends each once instead of once per page; freshness still comes from the 6-hour data cache underneath.
const BURST_MS = 10 * 60_000;

/**
 * Keeps a source's last good list for 6 hours. A failed or empty refresh throws inside the data cache, so Next keeps
 * serving the previous list instead of storing nothing: one bad MAL or AniList response cannot erase their dates.
 */
const lastGood = <T,>(fetchList: () => Promise<T[]>, key: string) => shared(unstable_cache(async () => {
  const list = await fetchList();
  if (list.length === 0) throw new Error(`${key}: empty response, keeping the last good copy`);
  return list;
}, [key], { revalidate: 6 * 3600 }), BURST_MS);

// MAL adds expected times and announced sequels' dates; if it is missing or down, TMDB data is shown unchanged.
const malShows = lastGood(() => fetchMalShows(process.env.MAL_CLIENT_ID!), 'mal-shows-v1');
const malUpcoming = lastGood(() => fetchMalUpcoming(process.env.MAL_CLIENT_ID!), 'mal-upcoming-v1');
const malData = cache(async () => {
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) return null;
  const [shows, upcoming] = await Promise.all([
    malShows().catch((error) => { console.warn('MAL: broadcast times skipped:', String(error)); return []; }),
    malUpcoming().catch((error) => { console.warn('MAL: announced sequels skipped:', String(error)); return []; }),
  ]);
  return { shows, upcoming };
});
const withMal = async (seed: Seed): Promise<Seed> => {
  const mal = await malData();
  return mal ? withUpcomingSeasons(withBroadcastTimes(seed, mal.shows), mal.upcoming) : seed;
};

// AniList's 100 most popular announced sequels (owner-approved 2026-12-08); none if AniList is down.
const sharedAniListUpcoming = lastGood(() => fetchAniListUpcoming(), 'anilist-upcoming-v1');
const aniListUpcoming = cache(async (): Promise<AniUpcoming[]> =>
  sharedAniListUpcoming().catch((error) => { console.warn('AniList: upcoming sequels skipped:', String(error)); return []; }));
/** MAL broadcast times and announced sequels, then AniList's: every page that shows a title's releases goes through this, so they agree. */
const withSequels = async (seed: Seed): Promise<Seed> => withUpcomingSequels(await withMal(seed), await aniListUpcoming());

// shortcut: per source, only the 40 most popular announced sequels missing from the feed are looked up (2 TMDB calls each); raise if fans miss titles.
const SEQUEL_LOOKUPS = 40;
/** Brings in series whose next season MAL or AniList lists but TMDB's upcoming feed misses (no date on TMDB yet). */
async function withSequelSeries(seed: Seed, token: string): Promise<Seed> {
  const known = new Set(seed.anime.flatMap((a) => Object.values(a.titles).map(fold)));
  const missing = (sets: string[][]) => sets.filter((titles) => !titles.some((t) => known.has(fold(t)))).slice(0, SEQUEL_LOOKUPS);
  const [mal, anilist] = await Promise.all([malData(), aniListUpcoming()]);
  const lookups = [...missing((mal?.upcoming ?? []).map((u) => u.titles)), ...missing(anilist.map((u) => u.seriesTitles))];
  if (lookups.length === 0) return seed;
  const found = (await inBatches(lookups, 4, (titles) => findTmdbSeries(token, titles))).filter((s): s is Seed => s !== null);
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
    const tmdb = await withSequelSeries(await fetchTmdbSeed(process.env.TMDB_TOKEN!), process.env.TMDB_TOKEN!);
    // MAL first, so AniList adds only the sequels TMDB and MAL do not already announce.
    return withHistory(await withSequels(tmdb), await storedHistory());
  },
  // Bump the version whenever the stored shape changes, or the old copy keeps being served for up to 6 hours.
  ['live-seed-v9'], // v9: film dates carry their country's time zone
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

export async function loadSearch(query: string, page: number): Promise<CatalogSearch> {
  const token = process.env.TMDB_TOKEN;
  if (token) {
    const result = await searchTmdb(token, query, page);
    return { ...result, seed: await withSequels(result.seed) };
  }
  return { seed: { ...fictionalSeed, anime: searchAnime(fictionalSeed, query) }, page: 1, hasMore: false };
}

export const loadAnimeSeed = cache(async (slug: string): Promise<Seed | null> => {
  const token = process.env.TMDB_TOKEN;
  if (token && tmdbIdentity(slug)) {
    const seed = await fetchTmdbTitle(token, slug);
    return seed && withHistory(await withSequels(seed), await storedHistory());
  }
  const seed = await loadSeed();
  if (seed.unavailable) throw new Error('TMDB is unavailable');
  return seed.anime.some((a) => a.slug === slug) ? seed : null;
});

// ---- Extras: banner, trailer, staff, cast, keywords, recommendations, trending, catalog size.
// Each is optional: if TMDB is slow or down the pages render exactly as before, without the extra sections.

const cachedExtras = unstable_cache(async (animeId: string) => fetchTitleExtras(process.env.TMDB_TOKEN!, animeId), ['title-extras-v6'], { revalidate: 6 * 3600 }); // v6: watch providers (JustWatch via TMDB)

export async function loadTitleExtras(animeId: string): Promise<TitleExtras | null> {
  if (!process.env.TMDB_TOKEN) return null;
  try {
    return await cachedExtras(animeId);
  } catch (error) {
    console.warn('TMDB: title extras skipped:', animeId, String(error));
    return null;
  }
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
  (titles: string[], format: 'TV' | 'MOVIE', anilistId?: number) => fetchAniList(titles, format, fetch, anilistId),
  ['anilist-v7'], { revalidate: 6 * 3600 }, // v7: seasons linked through an OVA or film between them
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

// A page that rendered with a gap (no AniList, or TMDB down) calls this to be rebuilt soon: a cached value with a short
// life lowers the whole page's refresh time (Next's ISR takes the shortest), so it retries in 10 minutes, not 6 hours.
const quickRetry = unstable_cache(async () => true, ['page-retry'], { revalidate: 600 });
export const retryPageSoon = async () => { await quickRetry(); };

/**
 * A title's characters and seasons from AniList, or null. Skipped with fictional data and while building: a build
 * renders ~200 title pages at once and AniList allows 30 requests a minute. A page built without them, or whose
 * request was turned away, is refreshed again within 10 minutes and gets them once AniList answers.
 */
export async function loadAniList(anime: Anime): Promise<AniListTitle | null> {
  if (!process.env.TMDB_TOKEN) return null;
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    await retryPageSoon();
    return null;
  }
  try {
    const { anilistId } = await loadWikidata(anime);
    return await cachedAniList(Object.values(anime.titles), anime.format === 'MOVIE' ? 'MOVIE' : 'TV', anilistId);
  } catch (error) {
    console.warn('AniList: characters and seasons skipped, retrying within 10 minutes:', anime.id, String(error));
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
