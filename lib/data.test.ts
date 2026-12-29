import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAniList, loadAnimeSeed, loadNews, loadSearch, loadSeed, loadTitleExtras } from './data';
import { fetchTmdbSeed, fetchTmdbTitle, findTmdbTitle, searchTmdb } from './tmdb';
import { fetchAniList, fetchAniListUpcoming, parseUpcoming } from './anilist';
import { seed } from './seed';

// Outside Next.js there is no data cache; the wrapper itself is Next's, tested by Next.
// Records which cache entries a test touched, by key, so the AniList retry marker can be checked.
const touched: string[] = [];
vi.mock('next/cache', () => ({ unstable_cache: (fn: (...a: unknown[]) => unknown, keys: string[]) => (...a: unknown[]) => { touched.push(keys[0]!); return fn(...a); } }));

vi.mock('./tmdb', async (importOriginal) => ({
  ...await importOriginal<typeof import('./tmdb')>(),
  fetchTmdbSeed: vi.fn(), fetchTmdbTitle: vi.fn(), findTmdbTitle: vi.fn(), searchTmdb: vi.fn(),
}));
vi.mock('./anilist', async (importOriginal) => ({ ...await importOriginal<typeof import('./anilist')>(), fetchAniListUpcoming: vi.fn(), fetchAniList: vi.fn() }));

// Provider data is shared within the process for up to 10 minutes (`shared` in lib/http.ts); each test starts later
// on a fake clock so nothing one test loaded or failed carries over to the next.
let later = 0;
beforeEach(() => { later += 11 * 60_000; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + later); vi.mocked(fetchAniListUpcoming).mockResolvedValue([]); touched.length = 0; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe('server data selection', () => {
  it('keeps the no-token fictional search working', async () => {
    vi.stubEnv('TMDB_TOKEN', '');
    const result = await loadSearch('orchard', 1);
    expect(result.seed.fictional).toBe(true);
    expect(result.seed.anime.map((a) => a.id)).toEqual(['a-orchard', 'a-orchard-2']);
    expect(searchTmdb).not.toHaveBeenCalled();
  });

  it('searches the provider independently of the upcoming feed', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.mocked(searchTmdb).mockResolvedValue({ seed: { fictional: false, anime: [], events: [], evidence: [] }, page: 2, hasMore: false });
    expect((await loadSearch('older anime', 2)).page).toBe(2);
    expect(searchTmdb).toHaveBeenCalledWith('test', 'older anime', 2);
    expect(fetchTmdbSeed).not.toHaveBeenCalled();
  });

  it('marks a discovery outage as unavailable instead of replacing it with fictional releases', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.mocked(fetchTmdbSeed).mockRejectedValue(new Error('HTTP 401'));
    expect(await loadSeed()).toEqual({ fictional: false, unavailable: true, anime: [], events: [], evidence: [] });
    vi.mocked(searchTmdb).mockRejectedValue(new Error('HTTP 401'));
    await expect(loadSearch('anime', 1)).rejects.toThrow('HTTP 401');
  });

  it('fails a production build instead of shipping an empty schedule', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    vi.mocked(fetchTmdbSeed).mockRejectedValue(new Error('HTTP 503'));
    await expect(loadSeed()).rejects.toThrow('HTTP 503');
  });

  it('resolves an ID outside the feed, while retaining fictional slug lookup without a token', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.mocked(fetchTmdbTitle).mockResolvedValue({ fictional: false, anime: [], events: [], evidence: [] });
    expect((await loadAnimeSeed('tmdb-tv-101'))?.fictional).toBe(false);
    expect(fetchTmdbSeed).not.toHaveBeenCalled();
    vi.stubEnv('TMDB_TOKEN', '');
    expect(await loadAnimeSeed(seed.anime[0]!.slug)).toBe(seed);
    expect(await loadAnimeSeed('not-a-title')).toBeNull();
  });

  it('gives title pages and search the same AniList-announced sequels as Horizon', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    const title = { fictional: false, anime: [{ id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example Warriors' }, format: 'TV' as const }], events: [], evidence: [] };
    const entry = { id: 50, season: 'FALL', seasonYear: 2027, startDate: { year: 2027, month: null, day: null },
      title: { english: 'Example Warriors Season 3', romaji: 'Reigai Senshi 3rd Season', native: null },
      relations: { edges: [{ relationType: 'PREQUEL', node: { format: 'TV', title: { english: 'Example Warriors' } } }] } };
    vi.mocked(fetchAniListUpcoming).mockResolvedValue([parseUpcoming(entry)!]);
    vi.mocked(fetchTmdbTitle).mockResolvedValue(title);
    vi.mocked(searchTmdb).mockResolvedValue({ seed: title, page: 1, hasMore: false });
    const sequel = expect.objectContaining({ animeId: 'tmdb-tv-1', season: 3, window: { precision: 'SEASON', year: 2027, season: 'FALL' } });
    expect((await loadAnimeSeed('tmdb-tv-1'))?.events).toEqual([sequel]);
    expect((await loadSearch('example warriors', 1)).seed.events).toEqual([sequel]);
  });

  it('looks up new series and films TMDB’s feed misses, once each, and ranks and marks them', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    const entry = (id: number, english: string, over: object = {}) => parseUpcoming({ id, popularity: 100 * id, startDate: { year: 2027 }, title: { english },
      relations: { edges: [{ relationType: 'SOURCE', node: { type: 'MANGA', format: 'MANGA', countryOfOrigin: 'KR' } }] }, ...over })!;
    vi.mocked(fetchAniListUpcoming).mockResolvedValue([entry(1, 'Example Hunter'), entry(2, 'Example Hunter', { format: 'MOVIE' }), entry(3, 'Listed Already')]);
    const one = (id: string, en: string, format: 'TV' | 'MOVIE') => ({ fictional: false, anime: [{ id, slug: id, titles: { en }, format }], events: [], evidence: [] });
    vi.mocked(fetchTmdbSeed).mockResolvedValue(one('tmdb-tv-3', 'Listed Already', 'TV'));
    vi.mocked(findTmdbTitle).mockImplementation(async (_, l) => one(`tmdb-${l.kind}-1`, 'Example Hunter', l.kind === 'tv' ? 'TV' : 'MOVIE'));
    const { anime, events } = await loadSeed();
    expect(vi.mocked(findTmdbTitle).mock.calls.map(([, l]) => [l.kind, l.unreleased, l.titles])).toEqual([['tv', true, ['Example Hunter']], ['movie', true, ['Example Hunter']]]);
    expect(anime.map((a) => [a.id, a.anticipation, a.manhwa])).toEqual([['tmdb-tv-3', 300, true], ['tmdb-tv-1', 100, true], ['tmdb-movie-1', 200, true]]);
    expect(events.map((e) => [e.animeId, e.season])).toEqual([['tmdb-tv-1', 1], ['tmdb-tv-3', 1]]); // a film's dates come from TMDB
  });

  it('asks for a quick rebuild only when a page has to go without AniList', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); })); // Wikidata: none, so titles are matched
    const anime = { id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example Warriors' }, format: 'TV' as const };
    vi.mocked(fetchAniList).mockResolvedValue({ anilistId: 1, characters: [], seasons: [] });
    expect(await loadAniList(anime)).toEqual({ anilistId: 1, characters: [], seasons: [] });
    expect(touched).not.toContain('page-retry');
    vi.mocked(fetchAniList).mockRejectedValue(new Error('AniList failed: HTTP 429'));
    expect(await loadAniList(anime)).toBeNull();
    expect(touched).toContain('page-retry');
    vi.mocked(fetchAniList).mockClear();
    expect(await loadAniList(anime)).toBeNull();
    expect(fetchAniList).not.toHaveBeenCalled(); // backed off for 60s instead of hammering AniList
    vi.unstubAllGlobals();
  });
});

describe('news on stored pages', () => {
  it('comes from its own 6-hour copy, so the hourly feed does not rebuild the whole page', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.mocked(fetchTmdbSeed).mockResolvedValue({ fictional: false, anime: [], events: [], evidence: [] });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<rss><channel></channel></rss>')));
    await loadNews();
    expect(touched).toContain('ann-6h-v1');
    touched.length = 0;
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await loadNews(true);
    expect(touched).toContain('ann-news-v1');
    expect(touched).not.toContain('ann-6h-v1');
    vi.unstubAllGlobals();
  });
});

describe('a title page built while TMDB was failing', () => {
  it('is rebuilt soon instead of staying without its extras for hours', async () => {
    vi.stubEnv('TMDB_TOKEN', 'test');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
    expect(await loadTitleExtras('tmdb-tv-1')).toBeNull();
    expect(touched).toContain('page-retry');
    vi.unstubAllGlobals();
  });
});
