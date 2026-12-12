import { describe, expect, it, vi } from 'vitest';
import { dropInvalid, isAnime, fetchTmdbSeed, fetchTmdbTitle, findTmdbTitle, mapMovie, mapTv, searchTmdb, tmdbGet, tmdbIdentity, assertComplete } from './tmdb';
import { seedProblems } from './validate';
import { posterUrl } from './poster';

// Hand-written payloads shaped like TMDB responses; not real TMDB content.
const NOW = '2026-11-17T06:00:00Z';
const tv = (over: object = {}) => ({
  id: 101, name: 'Example Series', original_name: 'イグザンプル', first_air_date: '2026-10-03', status: 'Returning Series',
  production_companies: [{ name: 'Studio A' }], networks: [{ name: 'Example TV', origin_country: 'JP' }],
  next_episode_to_air: { air_date: '2026-11-21', episode_number: 8, season_number: 1 }, ...over,
});

describe('catalog search independent of discovery', () => {
  it('shows an in-production movie with no date as an upcoming TBA release', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      const body = path === '/3/search/movie' ? { results: [{ id: 9, title: 'Example sequel', original_language: 'ja', genre_ids: [16], release_date: '' }], total_pages: 1 }
        : path === '/3/search/tv' ? { results: [], total_pages: 1 }
        : { id: 9, title: 'Example sequel', original_language: 'ja', genres: [{ id: 16 }], status: 'In Production', release_dates: { results: [] } };
      return new Response(JSON.stringify(body));
    });
    const result = await searchTmdb('t', 'Example', 1, fetchImpl as typeof fetch);
    expect(result.seed.events).toEqual([expect.objectContaining({ animeId: 'tmdb-movie-9', status: 'IN_PRODUCTION', window: { precision: 'TBA' } })]);
  });
  it('finds older anime, keeps TV/movie IDs distinct, filters non-anime and preserves provider alias matches', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.pathname === '/3/tv/101') return new Response(JSON.stringify({ id: 101, name: 'Different display name', original_language: 'ja', genres: [{ id: 16 }], status: 'Ended' }));
      if (u.pathname === '/3/movie/101') return new Response(JSON.stringify({ id: 101, title: 'Example Film', original_language: 'ja', genres: [{ id: 16 }], status: 'Released' }));
      expect(u.searchParams.get('query')).toBe('alias & name');
      expect(u.searchParams.get('page')).toBe('2');
      const result = u.pathname.endsWith('/tv')
        ? { id: 101, name: 'Different display name', original_language: 'ja', genre_ids: [16], first_air_date: '2002-10-03' }
        : { id: 101, title: 'Example Film', original_language: 'ja', genre_ids: [16] };
      return new Response(JSON.stringify({ results: [result, result, { ...result, id: 102, original_language: 'en' }, { ...result, id: 103, genre_ids: [18] }, { ...result, id: 104, adult: true }, null], total_pages: 3 }));
    });
    const result = await searchTmdb('t', 'alias & name', 2, fetchImpl as typeof fetch);
    expect(result.seed.anime.map((a) => a.id)).toEqual(['tmdb-tv-101', 'tmdb-movie-101']);
    expect(result.seed.anime[0]?.slug).toBe('tmdb-tv-101');
    expect(result.seed.events).toEqual([]); // a catalog hit is not a new release claim
    expect(result.hasMore).toBe(true);
    expect(seedProblems(result.seed)).toEqual([]);
  });

  it('retains catalog hits but marks release lookup failures as incomplete', async () => {
    const fetchImpl = vi.fn(async (url: string) => new URL(url).pathname.startsWith('/3/search/')
      ? new Response(JSON.stringify({ results: [{ id: 101, name: 'Example', original_language: 'ja', genre_ids: [16] }], total_pages: 1 }))
      : new Response('{}', { status: 404 }));
    const result = await searchTmdb('t', 'Example', 1, fetchImpl as typeof fetch);
    expect(result.incomplete).toBe(true);
    expect(result.seed.anime.some((a) => a.id === 'tmdb-tv-101')).toBe(true);
    expect(result.seed.events).toEqual([]);
  });

  it('does not query blank input and rejects malformed responses rather than calling them no matches', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}'));
    expect((await searchTmdb('t', ' ', 1, fetchImpl)).seed.anime).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(searchTmdb('t', 'example', 1, fetchImpl)).rejects.toThrow('Invalid TMDB search response');
  });

  it('bounds pages and distinguishes authentication failures from no results', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      expect(new URL(url).searchParams.get('page')).toBe('1');
      return new Response(JSON.stringify({ results: [], total_pages: 1 }));
    });
    expect((await searchTmdb('t', 'x', 9999, fetchImpl as typeof fetch)).hasMore).toBe(false);
    await expect(searchTmdb('t', 'x', 1, vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))).rejects.toThrow('HTTP 401');
  });
});

describe('catalog title lookup', () => {
  it('opens a title absent from discovery using a stable ID and validates optional fields', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify(tv({
      original_language: 'ja', genres: [{ id: 16 }], production_companies: {}, networks: [null], next_episode_to_air: null,
    }))));
    const seed = await fetchTmdbTitle('t', 'tmdb-tv-101', NOW, fetchImpl);
    expect(seed?.anime[0]).toMatchObject({ id: 'tmdb-tv-101', slug: 'tmdb-tv-101' });
    expect(seed?.events).toEqual([]);
    expect(seedProblems(seed!)).toEqual([]);
  });

  it('loads movie dates without inventing a time or accepting malformed nested rows', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 7, title: 'Film', original_language: 'ja', genres: [{ id: 16 }],
      release_dates: { results: [null, { iso_3166_1: 'JP', release_dates: [null, { type: 3, release_date: '2027-03-12T00:00:00Z' }] }] } })));
    const seed = await fetchTmdbTitle('t', 'tmdb-movie-7', NOW, fetchImpl);
    expect(seed?.events[0]?.window).toEqual({ precision: 'DAY', localDate: '2027-03-12', timezone: 'Asia/Tokyo' });
    expect(seedProblems(seed!)).toEqual([]);
  });

  it('rejects unsafe IDs before fetching and distinguishes missing titles from provider errors', async () => {
    const fetchImpl = vi.fn();
    expect(tmdbIdentity('tmdb-tv-../secrets')).toBeNull();
    expect(await fetchTmdbTitle('t', 'tmdb-tv-0', NOW, fetchImpl)).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
    fetchImpl.mockResolvedValue(new Response('{}', { status: 404 }));
    expect(await fetchTmdbTitle('t', 'tmdb-tv-101', NOW, fetchImpl)).toBeNull();
    fetchImpl.mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(fetchTmdbTitle('t', 'tmdb-tv-101', NOW, fetchImpl)).rejects.toThrow('HTTP 401');
  });
});

describe('mapTv', () => {
  it('keeps future season premieres when next_episode_to_air is missing, without making up a time', () => {
    const mapped = mapTv(tv({ next_episode_to_air: null, seasons: [
      { season_number: 1, air_date: '2026-10-03' }, { season_number: 2, air_date: '2027-01-08' },
      { season_number: 3, air_date: null }, null,
    ] }), NOW)!;
    expect(mapped.events).toEqual([expect.objectContaining({ season: 2, episode: 1, status: 'SCHEDULED', window: { precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' } })]);
    expect(seedProblems({ fictional: false, anime: [mapped.anime], events: mapped.events, evidence: [mapped.evidence] })).toEqual([]);
  });

  it('does not duplicate the next episode as a season premiere', () => {
    const mapped = mapTv(tv({ next_episode_to_air: { air_date: '2027-01-08', season_number: 2, episode_number: 1 },
      seasons: [{ season_number: 2, air_date: '2027-01-08' }, { season_number: 2, air_date: '2027-01-08' }] }), NOW)!;
    expect(mapped.events).toHaveLength(1);
    expect(mapped.events[0]?.season).toBe(2);
  });
  it('turns the next episode into a Japan-date event with no invented time', () => {
    const m = mapTv(tv(), NOW)!;
    expect(m.anime).toMatchObject({ id: 'tmdb-tv-101', slug: 'example-series-101', titles: { en: 'Example Series', ja: 'イグザンプル' }, format: 'TV', studios: ['Studio A'] });
    expect(m.events).toEqual([expect.objectContaining({
      id: 'tmdb-tv-101-s1e8', kind: 'TV_BROADCAST', episode: 8, region: 'JP', platform: 'Example TV', status: 'SCHEDULED',
      window: { precision: 'DAY', localDate: '2026-11-21', timezone: 'Asia/Tokyo' },
    })]);
    expect(m.evidence).toMatchObject({ sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/101', confidence: 'SECONDARY' });
  });

  it('uses a future premiere date when no episode is scheduled', () => {
    const m = mapTv(tv({ next_episode_to_air: null, first_air_date: '2027-01-08' }), NOW)!;
    expect(m.events[0]).toMatchObject({ id: 'tmdb-tv-101-premiere', episode: 1, window: { precision: 'DAY', localDate: '2027-01-08' } });
  });

  it('falls back to TBA for an announced show and to nothing for an aired one', () => {
    expect(mapTv(tv({ next_episode_to_air: null, first_air_date: '', status: 'In Production' }), NOW)!.events[0])
      .toMatchObject({ window: { precision: 'TBA' }, status: 'IN_PRODUCTION' });
    expect(mapTv(tv({ next_episode_to_air: { air_date: '2026-11-01' }, first_air_date: '2026-01-01', status: 'Ended' }), NOW)!.events).toEqual([]);
  });

  it('rejects records without an id or name, and keeps slugs for non-Latin names', () => {
    expect(mapTv(tv({ name: '' }), NOW)).toBeNull();
    expect(mapTv(tv({ id: 'x' }), NOW)).toBeNull();
    expect(mapTv(tv({ name: '葬送のフリーレン' }), NOW)!.anime.slug).toBe('title-101');
    expect(mapTv(tv({ name: 'The Laid-Off Cheat-Granting Mage Enjoys a Second Lease on Life' }), NOW)!.anime.slug)
      .toBe('the-laid-off-cheat-granting-mage-enjoys-a-second-lease-on-101');
  });
});

describe('mapMovie', () => {
  it('does not turn a rumored film into an announced release', () => {
    expect(mapMovie({ id: 8, title: 'Rumored film', original_title: 'Rumored film', status: 'Rumored' }, { results: [] }, NOW)!.events).toEqual([]);
  });
  const dates = { results: [
    { iso_3166_1: 'JP', release_dates: [{ release_date: '2027-03-12T00:00:00.000Z', type: 3 }, { release_date: '2027-02-01T00:00:00.000Z', type: 1 }] },
    { iso_3166_1: 'IN', release_dates: [{ release_date: '2027-04-02T00:00:00.000Z', type: 2 }] },
    { iso_3166_1: 'FR', release_dates: [{ release_date: '2027-04-09T00:00:00.000Z', type: 3 }] },
    { iso_3166_1: 'US', release_dates: [{ release_date: '2027-05-01T00:00:00.000Z', type: 4 }] },
  ] };

  it('keeps theatrical dates per country, ignoring premieres, digital and other regions', () => {
    const m = mapMovie({ id: 7, title: 'Example Film', original_title: 'Example Film' }, dates, NOW)!;
    expect(m.anime).toMatchObject({ id: 'tmdb-movie-7', titles: { en: 'Example Film' }, format: 'MOVIE' });
    expect(m.events.map((e) => [e.id, e.region, e.window])).toEqual([
      ['tmdb-movie-7-jp', 'JP', { precision: 'DAY', localDate: '2027-03-12', timezone: 'Asia/Tokyo' }],
      ['tmdb-movie-7-in', 'IN', { precision: 'DAY', localDate: '2027-04-02', timezone: 'Asia/Kolkata' }],
    ]);
  });

  it('marks a film with no dated release as announced', () => {
    const m = mapMovie({ id: 8, title: 'Later Film', original_title: 'Later Film', status: 'Post Production' }, { results: [] }, NOW)!;
    expect(m.events[0]).toMatchObject({ kind: 'ANNOUNCEMENT', window: { precision: 'TBA' }, status: 'IN_PRODUCTION' });
  });
});

describe('tmdbGet', () => {
  const response = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers });

  it('sends the token and retries after a 429 using Retry-After', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response(429, {}, { 'retry-after': '2' }))
      .mockResolvedValueOnce(response(200, { ok: 1 }));
    const sleep = vi.fn().mockResolvedValue(undefined);
    await expect(tmdbGet('/x', 'secret', fetchImpl, sleep)).resolves.toEqual({ ok: 1 });
    expect(sleep).toHaveBeenCalledWith(2000);
    expect(fetchImpl.mock.calls[0]![1].headers.Authorization).toBe('Bearer secret');
  });

  it('retries a dropped connection, then gives up after 3 attempts', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const flaky = vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(response(200, { ok: 2 }));
    await expect(tmdbGet('/x', 't', flaky, sleep)).resolves.toEqual({ ok: 2 });
    const down = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    await expect(tmdbGet('/x', 't', down, sleep)).rejects.toThrow('fetch failed');
    expect(down).toHaveBeenCalledTimes(3);
  });

  it('gives up after 3 attempts and does not retry a 401', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    await expect(tmdbGet('/x', 't', vi.fn().mockResolvedValue(response(503)), sleep)).rejects.toThrow('HTTP 503');
    expect(sleep).toHaveBeenCalledTimes(2);
    const unauthorized = vi.fn().mockResolvedValue(response(401));
    await expect(tmdbGet('/x', 't', unauthorized, sleep)).rejects.toThrow('HTTP 401');
    expect(unauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('fetchTmdbSeed', () => {
  it('builds a valid, non-fictional seed and skips a title whose details fail', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      const body =
        path === '/3/discover/tv' ? { results: [{ id: 101 }, { id: 102 }] }
        : path === '/3/discover/movie' ? { results: [{ id: 7, title: 'Example Film', original_title: 'Example Film' }] }
        : path === '/3/tv/101' ? tv()
        : path === '/3/movie/7' ? { id: 7, genres: [{ id: 16, name: 'Animation' }, { id: 878, name: 'Science Fiction' }], keywords: { keywords: [{ id: 1, name: 'Mecha' }, { id: 2, name: 'anime' }] },
          release_dates: { results: [{ iso_3166_1: 'JP', release_dates: [{ release_date: '2027-03-12T00:00:00.000Z', type: 3 }] }] } }
        : null;
      return body ? new Response(JSON.stringify(body)) : new Response('{}', { status: 404 });
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seed = await fetchTmdbSeed('t', NOW, fetchImpl as unknown as typeof fetch);
    warn.mockRestore();
    expect(seed.fictional).toBe(false);
    expect(seed.anime.map((a) => a.id)).toEqual(['tmdb-tv-101', 'tmdb-movie-7']);
    expect(seedProblems(seed)).toEqual([]);
    // Film genres and keywords come from the one details request, which also carries the release dates.
    expect(seed.anime.find((a) => a.id === 'tmdb-movie-7')?.tags).toEqual(['Sci-Fi', 'Mecha']);
    expect(seed.events.some((e) => e.animeId === 'tmdb-movie-7' && e.region === 'JP')).toBe(true);
    expect(fetchImpl.mock.calls.map(([u]) => String(u)).some((u) => u.includes('/movie/7?') && u.includes('append_to_response=release_dates,keywords'))).toBe(true);
  });
  it('follows every discover page, not just the first two', async () => {
    const requested: string[] = [];
    const fetchImpl = vi.fn(async (url: string) => {
      const u = new URL(url);
      if (!u.searchParams.has('with_keywords')) requested.push(u.pathname + '?page=' + u.searchParams.get('page'));
      if (u.pathname === '/3/discover/tv' && u.searchParams.has('air_date.gte')) {
        const page = Number(u.searchParams.get('page'));
        return new Response(JSON.stringify({ total_pages: 4, results: [{ id: 200 + page }] }));
      }
      if (u.pathname.startsWith('/3/discover/')) return new Response(JSON.stringify({ total_pages: 1, results: [] }));
      const id = Number(u.pathname.split('/').pop());
      return new Response(JSON.stringify(tv({ id, name: `Show ${id}` })));
    });
    const seed = await fetchTmdbSeed('t', NOW, fetchImpl as unknown as typeof fetch);
    expect(seed.anime.map((a) => a.id)).toEqual(['tmdb-tv-201', 'tmdb-tv-202', 'tmdb-tv-203', 'tmdb-tv-204']);
    expect(requested.filter((r) => r.startsWith('/3/discover/tv')).length).toBe(5); // 4 airing pages + 1 premieres page
  });
});

describe('dropInvalid', () => {
  it('removes only the title with a broken record', () => {
    const good = mapTv(tv(), NOW)!;
    const bad = mapTv(tv({ id: 102, next_episode_to_air: { air_date: '2026-11-31', episode_number: 1, season_number: 1 } }), NOW)!;
    bad.events.push({ ...good.events[0]!, id: 'tmdb-tv-102-x', animeId: 'tmdb-tv-102', window: { precision: 'DAY', localDate: '2026-02-30' } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seed = dropInvalid({ fictional: false, anime: [good.anime, bad.anime], events: [...good.events, ...bad.events], evidence: [good.evidence, bad.evidence] });
    warn.mockRestore();
    expect(seed.anime.map((a) => a.id)).toEqual(['tmdb-tv-101']);
    expect(seedProblems(seed)).toEqual([]);
  });
});

describe('poster art and details', () => {
  it('keeps a TMDB poster path, a short synopsis and genre names (not "Animation")', () => {
    const m = mapTv(tv({ poster_path: '/aB3_x-9.jpg', overview: '  A quiet story.  ', genres: [{ id: 16, name: 'Animation' }, { id: 18, name: 'Drama' }] }), NOW)!;
    expect(m.anime).toMatchObject({ posterPath: '/aB3_x-9.jpg', overview: 'A quiet story.', genres: ['Drama'] });
    expect(posterUrl(m.anime.posterPath!, 'w154')).toBe('https://image.tmdb.org/t/p/w154/aB3_x-9.jpg');
  });

  it('drops poster paths that are not plain TMDB image files and cuts long synopses at a word', () => {
    for (const poster_path of ['https://evil.example/x.jpg', '/../x.jpg', '/x.svg', '', null]) {
      expect(mapTv(tv({ poster_path }), NOW)!.anime.posterPath).toBeUndefined();
    }
    const overview = mapTv(tv({ overview: 'word '.repeat(100) }), NOW)!.anime.overview!;
    expect(overview.length).toBeLessThanOrEqual(301);
    expect(overview.endsWith('word…')).toBe(true);
  });

  it('carries the poster through a title lookup and a movie listing', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 101, name: 'Example', original_language: 'ja', genres: [{ id: 16 }], status: 'Ended', poster_path: '/p.png' })));
    expect((await fetchTmdbTitle('t', 'tmdb-tv-101', NOW, fetchImpl as typeof fetch))!.anime[0]!.posterPath).toBe('/p.png');
    expect(mapMovie({ id: 7, title: 'Film', original_title: 'Film', poster_path: '/m.jpg' }, { results: [] }, NOW)!.anime.posterPath).toBe('/m.jpg');
  });
});

describe('popularity', () => {
  it('keeps TMDB�s popularity score and drops anything that is not a non-negative number', () => {
    expect(mapTv(tv({ popularity: 12.5 }), NOW)!.anime.popularity).toBe(12.5);
    for (const popularity of [-1, Number.NaN, '5', null]) expect(mapTv(tv({ popularity }), NOW)!.anime.popularity).toBeUndefined();
  });
});

describe('findTmdbTitle', () => {
  const result = (id: number, name: string) => ({ id, name, original_name: name, original_language: 'ja', genre_ids: [16] });
  const search = (results: object[]) => vi.fn(async () => new Response(JSON.stringify({ results })));
  it('returns nothing, after one search, when no title matches exactly or two do', async () => {
    for (const results of [[result(1, 'Example Warriors Zero')], [result(1, 'Example Warriors'), result(2, 'Example Warriors')]]) {
      const fetchImpl = search(results);
      expect(await findTmdbTitle('t', { titles: ['Example Warriors'], kind: 'tv', unreleased: false }, fetchImpl as unknown as typeof fetch)).toBeNull();
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });
  const site = (results: object[]) => vi.fn(async (url: string) => {
    const path = new URL(url).pathname;
    const id = Number(path.split('/').pop());
    return new Response(JSON.stringify(path.startsWith('/3/search/') ? { results } : { ...result(id, 'Example Warriors'), title: 'Example Warriors', genres: [{ id: 16 }], status: 'In Production' }));
  });
  const find = (kind: 'tv' | 'movie', unreleased: boolean, results: object[]) =>
    findTmdbTitle('t', { titles: ['Example Warriors'], kind, unreleased }, site(results) as unknown as typeof fetch);
  it('matches a new series only to the one that has not aired, never to the old show it remakes', async () => {
    const old = { ...result(1, 'Example Warriors'), first_air_date: '1998-04-01' };
    const remake = { ...result(2, 'Example Warriors'), first_air_date: '' };
    expect((await find('tv', true, [old, remake]))?.anime[0]?.id).toBe('tmdb-tv-2');
    expect(await find('tv', true, [old])).toBeNull();
    expect(await find('tv', true, [remake, { ...remake, id: 3 }])).toBeNull(); // ambiguous
    expect((await find('tv', false, [old]))?.anime[0]?.id).toBe('tmdb-tv-1'); // a sequel belongs to the show that aired
  });
  it('finds an undated film among films', async () => {
    const film = { id: 9, title: 'Example Warriors', original_title: 'x', original_language: 'ja', genre_ids: [16], release_date: '' };
    expect((await find('movie', true, [film]))?.anime[0]?.id).toBe('tmdb-movie-9');
  });
  it('searches again by the Japanese title when the first finds nothing', async () => {
    const queries: string[] = [];
    const fetchImpl = vi.fn(async (url: string) => { queries.push(new URL(url).searchParams.get('query')!); return new Response(JSON.stringify({ results: [] })); });
    expect(await findTmdbTitle('t', { titles: ['Reigai Senshi', '例外戦士'], kind: 'tv', unreleased: true }, fetchImpl as unknown as typeof fetch)).toBeNull();
    expect(queries).toEqual(['Reigai Senshi', '例外戦士']);
  });
});

describe('Korean and Chinese manhwa adaptations', () => {
  const korean = (over: object = {}) => ({
    ...tv({ original_name: '예시', original_language: 'ko', origin_country: ['KR'], networks: [{ name: 'Tokyo Net', origin_country: 'JP' }, { name: 'Seoul Net', origin_country: 'KR' }] }),
    genres: [{ id: 16, name: 'Animation' }], keywords: { results: [{ name: 'based on manhwa' }] }, ...over,
  });
  const serve = (record: object) => (async () => new Response(JSON.stringify(record))) as unknown as typeof fetch;
  it('accepts one only with TMDB’s manhwa tag and a country, never by language alone', () => {
    expect(isAnime(korean())).toBe(true);
    expect(isAnime(korean({ original_language: 'zh', origin_country: ['CN'] }))).toBe(true);
    expect(isAnime(korean({ keywords: { results: [{ name: 'based on webcomic or webtoon' }] } }))).toBe(false);
    expect(isAnime(korean({ keywords: undefined }))).toBe(false); // a list row
    expect(isAnime(korean({ origin_country: [] }))).toBe(false);
    expect(isAnime(korean({ genres: [{ id: 18, name: 'Drama' }] }))).toBe(false); // live action
    expect(isAnime(korean({ adult: true }))).toBe(false);
    expect(isAnime(korean({ original_language: 'en', origin_country: ['US'] }))).toBe(false);
  });
  it('gives its releases its own country, date zone and channel, never Japan’s', async () => {
    const seed = (await fetchTmdbTitle('t', 'tmdb-tv-101', NOW, serve(korean())))!;
    expect(seed.anime[0]).toMatchObject({ country: 'KR', manhwa: true, titles: { en: 'Example Series', ko: '예시' } });
    expect(seed.events[0]).toMatchObject({ region: 'KR', platform: 'Seoul Net', window: { precision: 'DAY', timezone: 'Asia/Seoul' } });
    expect(seedProblems(seed)).toEqual([]);
    expect((await fetchTmdbTitle('t', 'tmdb-tv-101', NOW, serve(korean({ original_language: 'ja', origin_country: ['JP'] }))))!.events[0]).toMatchObject({ region: 'JP', platform: 'Tokyo Net', window: { timezone: 'Asia/Tokyo' } });
  });
  it('shows a Korean search hit only when its own record proves it', async () => {
    const hit = (id: number, name: string) => ({ id, name, original_name: name, original_language: 'ko', genre_ids: [16] });
    const fetchImpl = vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === '/3/search/tv') return new Response(JSON.stringify({ results: [hit(101, 'Proven'), hit(102, 'Not a manhwa')], total_pages: 1 }));
      if (path === '/3/search/movie') return new Response(JSON.stringify({ results: [], total_pages: 1 }));
      return new Response(JSON.stringify(path.endsWith('/101') ? korean() : korean({ id: 102, keywords: { results: [] } })));
    });
    const result = await searchTmdb('t', 'x', 1, fetchImpl as unknown as typeof fetch);
    expect(result.seed.anime.map((a) => a.id)).toEqual(['tmdb-tv-101']);
    expect(result.incomplete).toBe(false); // ruled out, not failed
  });
  it('adds tagged titles to the schedule only when something is ahead', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.pathname.startsWith('/3/discover/')) return new Response(JSON.stringify({ total_pages: 1, results: u.pathname.endsWith('/tv') && u.searchParams.has('with_keywords') ? [{ id: 1 }, { id: 2 }] : [] }));
      return new Response(JSON.stringify(korean(u.pathname.endsWith('/1') ? { id: 1, first_air_date: '', next_episode_to_air: null, status: 'Planned' } : { id: 2, next_episode_to_air: null, status: 'Returning Series' })));
    });
    const seed = await fetchTmdbSeed('t', NOW, fetchImpl as unknown as typeof fetch);
    expect(seed.events).toEqual([expect.objectContaining({ animeId: 'tmdb-tv-1', region: 'KR', window: { precision: 'TBA' } })]);
    expect(seed.anime).toHaveLength(1);
  });
});

describe('facts used to rank and group', () => {
  it('marks manhwa adaptations by TMDB’s own keyword, not by the webcomic one Japanese web comics share', () => {
    const tagged = (name: string) => mapTv(tv({ keywords: { results: [{ name }] } }), NOW)!.anime.manhwa;
    expect(tagged('based on manhwa')).toBe(true);
    expect(tagged('based on webcomic or webtoon')).toBeUndefined();
  });
  it('does not announce a series that has already aired, even if TMDB still says In Production', () => {
    const status = { status: 'In Production', next_episode_to_air: null };
    expect(mapTv(tv(status), NOW)!.events).toEqual([]);
    expect(mapTv(tv({ ...status, first_air_date: undefined }), NOW)!.events).toHaveLength(1);
  });
  it('marks a series that has started', () => {
    expect(mapTv(tv(), NOW)!.anime.aired).toBe(true);
    expect(mapTv(tv({ first_air_date: '2027-01-05' }), NOW)!.anime.aired).toBeUndefined();
    expect(mapTv(tv({ first_air_date: undefined }), NOW)!.anime.aired).toBeUndefined();
  });
});

describe('assertComplete (never cache a partial schedule)', () => {
  it('accepts a full or nearly full schedule', () => {
    expect(() => assertComplete(200, 0)).not.toThrow();
    expect(() => assertComplete(200, 20)).not.toThrow();
  });
  it('refuses an empty schedule or one with more than 10% of titles missing, so the last good copy stays', () => {
    expect(() => assertComplete(0, 0)).toThrow(/no titles/);
    expect(() => assertComplete(200, 21)).toThrow(/21 of 200/);
  });
});
