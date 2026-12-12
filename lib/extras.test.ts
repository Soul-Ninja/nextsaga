import { describe, expect, it, vi } from 'vitest';
import { parseWatch, catalogLabel, fetchAllTime, fetchCatalogCount, fetchSeason, fetchTitleExtras, fetchTrending, linkedTitle, parseExtras, parseSeason, parseSeasons } from './extras';

const anime = (id: number, extra: Record<string, unknown> = {}) => ({ id, name: `Show ${id}`, original_language: 'ja', genre_ids: [16], poster_path: `/p${id}.jpg`, ...extra });
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

describe('parseExtras', () => {
  const tv = {
    backdrop_path: '/wide.jpg',
    videos: { results: [
      { site: 'YouTube', type: 'Featurette', official: true, key: 'aaaaaaaaaaa', name: 'Making of' },
      { site: 'Vimeo', type: 'Trailer', official: true, key: 'bbbbbbbbbbb' },
      { site: 'YouTube', type: 'Teaser', official: true, key: 'ccccccccccc', name: 'Teaser' },
      { site: 'YouTube', type: 'Trailer', official: true, key: 'ddddddddddd', name: 'Official Trailer' },
    ] },
    aggregate_credits: {
      cast: [
        { name: 'Mayumi Tanaka', profile_path: '/mt.jpg', roles: [{ character: 'Monkey D. Luffy (voice)' }] },
        { name: 'No Role', roles: [] },
        { name: 'Akemi Okamura', profile_path: 'https://evil.example/x.jpg', roles: [{ character: 'Nami (voice)' }] },
      ],
      crew: [
        { name: 'Masashi Koizuka', jobs: [{ job: 'Series Director' }] },
        { name: 'Hideaki Abe', jobs: [{ job: 'Assistant Director' }] },
        { name: 'Eiichiro Oda', jobs: [{ job: 'Original Story' }] },
        { name: 'Masashi Koizuka', jobs: [{ job: 'Storyboard' }] },
      ],
    },
    keywords: { results: [{ name: 'Pirate' }, { name: 'pirate' }, { name: 'anime' }, { name: 'friendship' }, { id: 3 }] },
    recommendations: { results: [anime(2), { ...anime(3), original_language: 'en' }, { ...anime(4), genre_ids: [18] }, { ...anime(5), adult: true }] },
  };

  it('lists YouTube trailers and teasers, official trailer first, and leaves out featurettes and other sites', () => {
    expect(parseExtras(tv, 'tv').trailers).toEqual([{ youtubeKey: 'ddddddddddd', name: 'Official Trailer' }, { youtubeKey: 'ccccccccccc', name: 'Teaser' }]);
  });
  it('drops bad keys and repeats, names unnamed videos by type, and gives an empty list when there are none', () => {
    const list = parseExtras({ videos: { results: [
      { site: 'YouTube', type: 'Trailer', key: 'javascript:alert(1)' },
      { site: 'YouTube', type: 'Teaser', key: 'eeeeeeeeeee' },
      { site: 'YouTube', type: 'Teaser', official: true, key: 'eeeeeeeeeee', name: 'PV' },
    ] } }, 'tv').trailers;
    expect(list).toEqual([{ youtubeKey: 'eeeeeeeeeee', name: 'PV' }]);
    expect(parseExtras({ videos: { results: [{ site: 'YouTube', type: 'Teaser', key: 'fffffffffff' }] } }, 'tv').trailers[0]?.name).toBe('Teaser');
    expect(parseExtras({}, 'tv').trailers).toEqual([]);
  });
  it('names the series director as Director and leaves out assistant directors', () => {
    expect(parseExtras(tv, 'tv').crew).toEqual([
      { role: 'Director', names: ['Masashi Koizuka'] },
      { role: 'Original creator', names: ['Eiichiro Oda'] },
    ]);
  });
  it('reads film credits too', () => {
    const film = { credits: { crew: [{ name: 'Mamoru Hosoda', job: 'Director' }], cast: [{ name: 'Kana Ichinose', character: 'Suzu (voice)' }] } };
    expect(parseExtras(film, 'movie').crew).toEqual([{ role: 'Director', names: ['Mamoru Hosoda'] }]);
    expect(parseExtras(film, 'movie').cast).toEqual([{ name: 'Kana Ichinose', character: 'Suzu' }]);
  });
  it('strips "(voice)", skips actors without a role, and drops photo paths that are not plain TMDB paths', () => {
    expect(parseExtras(tv, 'tv').cast).toEqual([
      { name: 'Mayumi Tanaka', character: 'Monkey D. Luffy', profilePath: '/mt.jpg' },
      { name: 'Akemi Okamura', character: 'Nami' },
    ]);
  });
  it('dedupes keywords, drops generic ones, and recommends anime only', () => {
    const extras = parseExtras(tv, 'tv');
    expect(extras.keywords).toEqual(['pirate', 'friendship']);
    expect(extras.recommendations).toEqual([{ id: 'tmdb-tv-2', title: 'Show 2', format: 'TV', posterPath: '/p2.jpg', genres: [] }]);
    expect(extras.backdropPath).toBe('/wide.jpg');
  });
  it('survives a malformed payload with empty sections instead of throwing', () => {
    for (const bad of [null, 'oops', [], { videos: 'x', aggregate_credits: { cast: 'x', crew: [null, 4] }, keywords: 7, recommendations: { results: {} }, backdrop_path: '../../etc', seasons: 'x' }]) {
      expect(parseExtras(bad, 'tv')).toEqual({ trailers: [], crew: [], cast: [], keywords: [], recommendations: [], genres: [], seasons: [], watch: null, themes: [], leads: [] });
    }
  });
});

describe('fetchTitleExtras', () => {
  it('asks for everything in one request and ignores IDs that are not TMDB titles', async () => {
    const urls: string[] = [];
    const fake = (async (url: string) => { urls.push(url); return json({ id: 241709 }); }) as typeof fetch;
    await fetchTitleExtras('t', 'tmdb-tv-241709', fake);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('/tv/241709?language=en-US&append_to_response=videos,aggregate_credits,keywords,recommendations');
    expect(await fetchTitleExtras('t', 'glass-orchard', fake)).toBeNull();
    expect(urls).toHaveLength(1);
  });
});

describe('linkedTitle', () => {
  it('needs a media type from the list or the caller', () => {
    expect(linkedTitle(anime(9))).toBeNull();
    expect(linkedTitle({ ...anime(9), media_type: 'tv' })?.id).toBe('tmdb-tv-9');
    expect(linkedTitle({ id: 7, title: 'Film', original_language: 'ja', genre_ids: [16], media_type: 'movie' })).toEqual({ id: 'tmdb-movie-7', title: 'Film', format: 'MOVIE' });
    expect(linkedTitle({ ...anime(9), media_type: 'person' })).toBeNull();
  });
});

describe('fetchTrending', () => {
  it('ranks anime in the list’s own order, skipping other titles and repeats, across pages', async () => {
    const pages: Record<number, unknown[]> = {
      1: [{ id: 1, name: 'Western drama', original_language: 'en', genre_ids: [18], media_type: 'tv' }, { ...anime(10), media_type: 'tv' }],
      2: [{ ...anime(10), media_type: 'tv' }, { id: 11, title: 'Anime film', original_language: 'ja', genre_ids: [16], media_type: 'movie' }],
    };
    const fake = (async (url: string) => {
      const page = Number(new URL(url).searchParams.get('page'));
      return json({ results: pages[page] ?? [], total_pages: 2 });
    }) as typeof fetch;
    expect((await fetchTrending('t', fake)).map((t) => [t.rank, t.id])).toEqual([[1, 'tmdb-tv-10'], [2, 'tmdb-movie-11']]);
  });
  it('stops at the page cap even if few anime turned up', async () => {
    let calls = 0;
    const fake = (async () => { calls++; return json({ results: [], total_pages: 500 }); }) as typeof fetch;
    expect(await fetchTrending('t', fake)).toEqual([]);
    expect(calls).toBe(15);
  });
  it('rejects a malformed page', async () => {
    await expect(fetchTrending('t', (async () => json({ nope: true })) as typeof fetch)).rejects.toThrow('Invalid TMDB trending response');
  });
});

describe('catalog count', () => {
  it('adds TV and film totals for the same scope as search', async () => {
    const fake = (async (url: string) => json({ total_results: url.includes('/discover/tv') ? 5514 : 6030 })) as typeof fetch;
    expect(await fetchCatalogCount('t', fake)).toBe(11544);
  });
  it('rejects a missing total rather than showing a made-up number', async () => {
    await expect(fetchCatalogCount('t', (async () => json({})) as typeof fetch)).rejects.toThrow();
  });
  it('rounds down to the thousand, never up', () => {
    expect(catalogLabel(11544)).toBe('11,000+');
    expect(catalogLabel(1999)).toBe('1,000+');
    expect(catalogLabel(640)).toBe('640');
  });
});

describe('fetchAllTime', () => {
  it('ranks series only by rating count, keeps anime only, and shows the top ten without exposing counts', async () => {
    const tv = [
      ...Array.from({ length: 11 }, (_, i) => ({ ...anime(100 + i), vote_count: 9000 - i * 500 })),
      { ...anime(1, { original_language: 'en' }), vote_count: 50000 }, // not anime
      { ...anime(2), vote_count: 'lots' }, // bad count
    ];
    const urls: string[] = [];
    const fake = (async (url: string) => { urls.push(url); return json({ results: tv }); }) as typeof fetch;
    const list = await fetchAllTime('t', fake);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('/discover/tv?');
    expect(urls[0]).toContain('sort_by=vote_count.desc');
    expect(list.map((t) => t.id).slice(0, 2)).toEqual(['tmdb-tv-100', 'tmdb-tv-101']);
    expect(list).toHaveLength(10);
    expect(list.every((t) => t.format === 'TV')).toBe(true);
    expect(list.map((t) => t.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(list.some((t) => t.id === 'tmdb-tv-1' || t.id === 'tmdb-tv-2')).toBe(false);
    expect(Object.keys(list[0]!)).not.toContain('votes');
  });
  it('rejects a malformed response', async () => {
    await expect(fetchAllTime('t', (async () => json({})) as typeof fetch)).rejects.toThrow('Invalid TMDB discover response');
  });
});

// Hand-written payloads shaped like TMDB season data; not real TMDB content.
describe('parseSeasons', () => {
  it('orders seasons, names unnamed ones, puts specials last and drops junk', () => {
    expect(parseSeasons([
      { season_number: 0, name: 'Specials', episode_count: 2 },
      { season_number: 2, name: '', episode_count: 0 },
      { season_number: 1, name: 'Season 1', episode_count: 12, air_date: '2024-07-02' },
      { season_number: 1, name: 'Duplicate', episode_count: 3 },
      { season_number: -1 }, 'nonsense',
    ])).toEqual([
      { number: 1, name: 'Duplicate', episodeCount: 3 },
      { number: 2, name: 'Season 2', episodeCount: 0 },
      { number: 0, name: 'Specials', episodeCount: 2 },
    ]);
  });
});

describe('parseSeason', () => {
  it('keeps episodes in order with only the facts TMDB gives', () => {
    expect(parseSeason({ season_number: 1, name: 'Season 1', overview: ' ', episodes: [
      { episode_number: 2, name: 'Second', air_date: '2024-07-10', runtime: 24, overview: 'Two.' },
      { episode_number: 1, name: '', air_date: 'soon' },
      { episode_number: 0, name: 'Zero' },
    ] })).toEqual({ number: 1, name: 'Season 1', episodes: [
      { number: 1, name: 'Episode 1' },
      { number: 2, name: 'Second', airDate: '2024-07-10', runtime: 24, overview: 'Two.' },
    ] });
  });
  it('rejects a response that is not a season', () => {
    expect(parseSeason({ episodes: [] })).toBeNull();
    expect(parseSeason(null)).toBeNull();
  });
});

describe('fetchSeason', () => {
  it('asks TMDB for one season of a series only, and treats 404 as no such season', async () => {
    const notFound = vi.fn(async () => new Response('{}', { status: 404 }));
    expect(await fetchSeason('t', 'tmdb-tv-5', 9, notFound as unknown as typeof fetch)).toBeNull();
    expect(String((notFound.mock.calls[0] as unknown[])[0])).toContain('/tv/5/season/9?');
    const never = vi.fn();
    expect(await fetchSeason('t', 'tmdb-movie-5', 1, never as unknown as typeof fetch)).toBeNull();
    expect(await fetchSeason('t', 'tmdb-tv-5', -1, never as unknown as typeof fetch)).toBeNull();
    expect(never).not.toHaveBeenCalled();
  });
});

describe('stills and ratings', () => {
  it('keeps a TMDB still path and rejects anything else', () => {
    const season = parseSeason({ season_number: 1, episodes: [
      { episode_number: 1, name: 'One', still_path: '/still1.jpg' },
      { episode_number: 2, name: 'Two', still_path: 'https://evil.example/x.jpg' },
    ] });
    expect(season?.episodes.map((e) => e.stillPath)).toEqual(['/still1.jpg', undefined]);
  });
  it('keeps TMDB’s score and number of ratings as given, for combining', () => {
    expect(parseExtras({ vote_average: 8.123, vote_count: 539 }, 'tv').rating).toEqual({ average: 8.123, count: 539 });
    expect(parseExtras({ vote_average: 9.5, vote_count: 0 }, 'tv').rating).toBeUndefined();
    expect(parseExtras({ vote_average: 0, vote_count: 500 }, 'tv').rating).toBeUndefined();
    expect(parseExtras({ vote_average: '9', vote_count: 500 }, 'tv').rating).toBeUndefined();
  });
});

describe('parseWatch (JustWatch data via TMDB)', () => {
  const p = (id: number, name: string, extra: Record<string, unknown> = {}) => ({ provider_id: id, provider_name: name, logo_path: `/l${id}.jpg`, display_priority: id, ...extra });
  const at = (link: string, services: Record<string, unknown>) => ({ results: { IN: { link, ...services }, US: { link: 'https://www.themoviedb.org/x', flatrate: [p(9, 'US only')] } } });
  it('keeps India’s services only, in TMDB’s display order and without repeats', () => {
    const out = parseWatch(at('https://www.themoviedb.org/tv/1/watch?locale=IN', {
      flatrate: [p(8, 'Netflix'), p(283, 'Crunchyroll', { display_priority: 1 })], free: [p(8, 'Netflix')], rent: [p(2, 'Apple TV', { logo_path: 'https://evil.example/x.png' })],
    }));
    expect(out?.stream.map((s) => s.name)).toEqual(['Crunchyroll', 'Netflix']);
    expect(out?.rent).toEqual([{ id: 2, name: 'Apple TV' }]); // a logo that is not a TMDB path is dropped
  });
  it('is null with nothing listed in India, a foreign link or a malformed response', () => {
    expect(parseWatch(at('https://www.themoviedb.org/x', { flatrate: [] }))).toBeNull();
    expect(parseWatch(at('https://evil.example/', { flatrate: [p(1, 'A')] }))).toBeNull();
    expect(parseWatch('oops')).toBeNull();
  });
});

describe('connections for similar anime and trivia', () => {
  it('keeps story themes, the main voices, director, studio and the most specific source', () => {
    const out = parseExtras({
      keywords: { results: [{ id: 1, name: 'anime' }, { id: 2, name: 'Based on manga' }, { id: 3, name: 'based on light novel' }, { id: 4, name: 'Magic' }, { id: 5, name: 'high school' }, { id: 6, name: 'japanese high school' }, { id: 7, name: 'child abuse' }, { name: 'no id' }] },
      aggregate_credits: {
        cast: [{ id: 10, name: 'Lead', roles: [{ character: 'Hero (voice)' }] }, { id: 11, name: 'No role', roles: [] }],
        crew: [{ id: 19, name: 'One Episode', jobs: [{ job: 'Director' }] }, { id: 20, name: 'Dir', jobs: [{ job: 'Series Director' }] }, { id: 21, name: 'Author', jobs: [{ job: 'Comic Book' }] }],
      },
      production_companies: [{ id: 29, name: 'Sotsu' }, { id: 30, name: 'Studio Clutch' }], // the ad agency is listed first
    }, 'tv');
    expect(out).toMatchObject({ themes: [{ id: 4, name: 'magic' }, { id: 6, name: 'japanese high school' }], leads: [{ id: 10, name: 'Lead', character: 'Hero' }], director: { id: 20, name: 'Dir' }, creator: { id: 21, name: 'Author' }, studio: { id: 30, name: 'Studio Clutch' }, source: 'light novel' });
  });
});
