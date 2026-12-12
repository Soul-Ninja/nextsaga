import { describe, expect, it, vi } from 'vitest';
import { aniSeasonFacts, combinedRating, episodesInSeason, fetchAniList, fetchAniListUpcoming, officialSite, parseUpcoming, partialLabel, pickCharacters, seasonName, seasonNumberOf, sequelName, splitSeasonSuffix, toSeasons, walkSequels, withAnnouncedSeasons, withUpcomingSequels, type AniSeason } from './anilist';
import type { ReleaseEvent, Seed } from './types';
import { seedProblems } from './validate';

// Hand-written payloads shaped like AniList GraphQL responses; not real AniList content.
const pic = (n: number) => `https://s4.anilist.co/file/anilistcdn/character/medium/b${n}-abcDEF.jpg`;
const edge = (role: string, name: string, image: unknown = pic(1)) => ({ role, node: { name: { full: name }, image: { medium: image } } });
const media = (over: object = {}) => ({
  id: 10, format: 'TV', title: { romaji: 'Reigai Senshi', english: 'Example Warriors', native: '例外戦士' },
  characters: { edges: [edge('SUPPORTING', 'Ren'), edge('MAIN', 'Aki'), edge('BACKGROUND', 'Crowd'), edge('MAIN', 'Mio', 'https://evil.example/x.jpg')] },
  ...over,
});
const page = (...list: object[]) => ({ data: { Page: { media: list } } });

describe('pickCharacters', () => {
  it('takes the one exact title match, main characters first, background left out, only AniList pictures kept', () => {
    expect(pickCharacters(page(media(), media({ id: 11, title: { romaji: 'Reigai Senshi Season 2' } })), ['Example Warriors', '例外戦士'], 'TV')).toEqual({
      anilistId: 10,
      characters: [{ name: 'Aki', role: 'MAIN', image: pic(1) }, { name: 'Mio', role: 'MAIN' }, { name: 'Ren', role: 'SUPPORTING', image: pic(1) }],
      seasons: [],
    });
  });
  it('matches the native title too, and never a film for a series or the other way round', () => {
    expect(pickCharacters(page(media()), ['例外戦士'], 'TV')?.anilistId).toBe(10);
    expect(pickCharacters(page(media({ format: 'MOVIE' })), ['Example Warriors'], 'TV')).toBeNull();
    expect(pickCharacters(page(media()), ['Example Warriors'], 'MOVIE')).toBeNull();
  });
  it('gives nothing when no title or more than one matches, or the payload is malformed', () => {
    expect(pickCharacters(page(media()), ['Something Else'], 'TV')).toBeNull();
    expect(pickCharacters(page(media(), media({ id: 12 })), ['Example Warriors'], 'TV')).toBeNull();
    expect(pickCharacters({ data: null }, ['Example Warriors'], 'TV')).toBeNull();
    expect(pickCharacters('oops', ['Example Warriors'], 'TV')).toBeNull();
    expect(pickCharacters(page(media({ characters: 'x' })), ['Example Warriors'], 'TV')).toEqual({ anilistId: 10, characters: [], seasons: [] });
  });
});

describe('fetchAniList', () => {
  it('sends one search with the first title and throws on a rate limit instead of retrying', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify(page(media()))));
    expect((await fetchAniList(['Example Warriors'], 'TV', ok as unknown as typeof fetch))?.anilistId).toBe(10);
    expect(JSON.parse(String((ok.mock.calls[0] as unknown as [string, RequestInit])[1].body)).variables).toEqual({ q: 'Example Warriors' });
    const limited = vi.fn(async () => new Response('{}', { status: 429 }));
    await expect(fetchAniList(['Example Warriors'], 'TV', limited as unknown as typeof fetch)).rejects.toThrow('HTTP 429');
    expect(limited).toHaveBeenCalledTimes(1);
  });
});

// ---- Seasons. Entries shaped like AniList media with nested relations (two levels per request).
const entry = (id: number, english: string | null, over: object = {}) => ({
  id, format: 'TV', episodes: 12, status: 'FINISHED', startDate: { year: 2016, month: 4, day: 4 }, title: { english, romaji: `Romaji ${id}` }, ...over,
});
const sequel = (node: object, relationType = 'SEQUEL') => ({ relationType, node });

describe('walkSequels', () => {
  it('follows series sequels, skips films and spin-offs, and says where the nesting ran out', () => {
    const third = entry(3, 'Example Season 3'); // no relations field: AniList's nesting stopped here
    const second = { ...entry(2, 'Example Season 2'), relations: { edges: [sequel({ ...entry(9, 'Film'), format: 'MOVIE' }), sequel(third)] } };
    const first = { ...entry(1, 'Example'), relations: { edges: [sequel(entry(8, 'Spin-off'), 'SPIN_OFF'), sequel(second)] } };
    const out = walkSequels(first, new Set([1]));
    expect(out.entries.map((e) => e.id)).toEqual([2, 3]);
    expect(out.continueFrom?.id).toBe(3);
  });
  it('stops at the last season and never loops', () => {
    const last = { ...entry(2, 'Example Season 2'), relations: { edges: [] } };
    expect(walkSequels({ ...entry(1, 'Example'), relations: { edges: [sequel(last)] } }, new Set([1]))).toEqual({ entries: [last], continueFrom: null });
    const loop = { ...entry(1, 'Example'), relations: { edges: [sequel({ ...entry(1, 'Example'), relations: { edges: [] } })] } };
    expect(walkSequels(loop, new Set([1])).entries).toEqual([]);
  });
});

describe('walkSequels through films and OVAs between seasons', () => {
  it('walks Season 1 -> OVA -> Season 2 (as AniList links some series) without listing the OVA', () => {
    const s2 = { ...entry(3, 'Example 2nd Season'), relations: { edges: [] } };
    const ova = { ...entry(2, 'Example OVA'), format: 'OVA', relations: { edges: [sequel(s2)] } };
    const s1 = { ...entry(1, 'Example'), relations: { edges: [sequel(ova)] } };
    expect(walkSequels(s1, new Set([1])).entries.map((e) => e.id)).toEqual([3]);
  });
  it('continues from an OVA when the nesting ran out there, and gives up after a run of films', () => {
    const ova = { ...entry(2, 'Example OVA'), format: 'OVA' }; // no relations: fetch more from here
    expect(walkSequels({ ...entry(1, 'Example'), relations: { edges: [sequel(ova)] } }, new Set([1]))).toEqual({ entries: [], continueFrom: ova });
    const film3 = { ...entry(5, 'Film 3'), format: 'MOVIE', relations: { edges: [sequel({ ...entry(6, 'Example S2'), relations: { edges: [] } })] } };
    const film2 = { ...entry(4, 'Film 2'), format: 'MOVIE', relations: { edges: [sequel(film3)] } };
    const film1 = { ...entry(3, 'Film 1'), format: 'MOVIE', relations: { edges: [sequel(film2)] } };
    expect(walkSequels({ ...entry(1, 'Example'), relations: { edges: [sequel(film1)] } }, new Set([1])).entries).toEqual([]);
  });
});

describe('seasonName and toSeasons', () => {
  it('names each season by what follows the series title, and keeps only the facts given', () => {
    const first = entry(1, 'Re:Example');
    expect(seasonName(first, first, 0)).toBe('Season 1');
    expect(seasonName(entry(2, 'Re:Example Season 2 Part 2'), first, 2)).toBe('Season 2 Part 2');
    expect(seasonName(entry(3, 'Re:Example: Final Arc'), first, 3)).toBe('Final Arc');
    expect(seasonName(entry(4, null, { title: { romaji: 'Romaji 1 5th Season' } }), first, 4)).toBe('5th Season');
    expect(seasonName(entry(5, 'Something Else'), first, 5)).toBe('Something Else');
    expect(toSeasons([first, entry(6, 'Re:Example Season 2', { episodes: null, status: 'NOT_YET_RELEASED', startDate: { year: 2027, month: null, day: null } })])).toEqual([
      { anilistId: 1, name: 'Season 1', episodes: 12, status: 'FINISHED', start: { year: 2016, month: 4, day: 4 } },
      { anilistId: 6, name: 'Season 2', status: 'NOT_YET_RELEASED', start: { year: 2027 } },
    ]);
  });
});

describe('episodesInSeason', () => {
  const seasons: AniSeason[] = [
    { anilistId: 1, name: 'Season 1', start: { year: 2016, month: 4, day: 4 } },
    { anilistId: 2, name: 'Season 2', start: { year: 2020, month: 7 } },
    { anilistId: 3, name: 'Season 3' }, // announced, no date
  ];
  const eps = [{ airDate: '2016-04-04' }, { airDate: '2016-09-19' }, { airDate: '2020-07-01' }, { airDate: '2020-07-08' }, {}];
  it('places episodes from a season start up to the next dated season', () => {
    expect(episodesInSeason(seasons, 0, eps)).toEqual([{ airDate: '2016-04-04' }, { airDate: '2016-09-19' }]);
    expect(episodesInSeason(seasons, 1, eps)).toEqual([{ airDate: '2020-07-01' }, { airDate: '2020-07-08' }]);
    expect(episodesInSeason(seasons, 2, eps)).toEqual([]); // undated: nothing can be placed in it
  });
});

describe('season wording', () => {
  it('labels dates exactly as precise as they are, and the state plainly', () => {
    expect(partialLabel({ year: 2016, month: 4, day: 4 })).toBe('Apr 4, 2016');
    expect(partialLabel({ year: 2027, month: 1 })).toBe('Jan 2027');
    expect(partialLabel({ year: 2027 })).toBe('2027');
    expect(aniSeasonFacts({ anilistId: 1, name: 'S', episodes: 25, status: 'FINISHED', start: { year: 2016, month: 4, day: 4 } })).toBe('25 episodes · Japan TV from Apr 4, 2016');
    expect(aniSeasonFacts({ anilistId: 1, name: 'S', episodes: 12, status: 'NOT_YET_RELEASED', start: { year: 2027 } })).toBe('Announced · 2027');
    expect(aniSeasonFacts({ anilistId: 1, name: 'S', status: 'NOT_YET_RELEASED' })).toBe('Announced');
  });
});

describe('fetchAniList seasons', () => {
  it('follows a long series with more requests from where the nesting stopped, and not for films', async () => {
    const s3 = entry(3, 'Example Warriors Season 3');
    const s2 = { ...entry(2, 'Example Warriors Season 2'), relations: { edges: [sequel(s3)] } };
    const first = { ...media(), ...entry(10, 'Example Warriors'), title: { english: 'Example Warriors', romaji: 'Reigai Senshi', native: '例外戦士' }, relations: { edges: [sequel(s2)] } };
    const s4 = { ...entry(4, 'Example Warriors Season 4'), relations: { edges: [] } };
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return new Response(JSON.stringify(body.variables.id === 3
        ? { data: { Media: { ...s3, relations: { edges: [sequel(s4)] } } } }
        : page(first)));
    });
    const out = await fetchAniList(['Example Warriors'], 'TV', fetchImpl as unknown as typeof fetch);
    expect(out?.seasons.map((s) => s.name)).toEqual(['Season 1', 'Season 2', 'Season 3', 'Season 4']);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const film = vi.fn(async () => new Response(JSON.stringify(page({ ...first, format: 'MOVIE' }))));
    expect((await fetchAniList(['Example Warriors'], 'MOVIE', film as unknown as typeof fetch))?.seasons).toEqual([]);
    expect(film).toHaveBeenCalledTimes(1);
  });
});

describe('trailers and official sites', () => {
  it('keeps a YouTube trailer ID and a plain http(s) official site, and nothing else', () => {
    const [a, b, c] = toSeasons([
      entry(1, 'Example', { trailer: { id: 'abcDEF_1234', site: 'youtube' }, externalLinks: [{ site: 'Twitter', url: 'https://x.com/ex' }, { site: 'Official Site', url: 'https://example.jp/' }] }),
      entry(2, 'Example Season 2', { trailer: { id: 'abc', site: 'youtube' }, externalLinks: [{ site: 'Official Site', url: 'javascript:alert(1)' }] }),
      entry(3, 'Example Season 3', { trailer: { id: 'abcDEF_1234', site: 'dailymotion' }, externalLinks: [{ site: 'Official Site', url: 'https://user:pw@example.jp/' }] }),
    ]);
    expect([a?.trailer, a?.officialSite]).toEqual(['abcDEF_1234', 'https://example.jp/']);
    expect([b?.trailer, b?.officialSite, c?.trailer, c?.officialSite]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('prefers the newest season’s official site', () => {
    expect(officialSite([{ anilistId: 1, name: 'S1', officialSite: 'https://one.jp/' }, { anilistId: 2, name: 'S2', officialSite: 'https://two.jp/' }, { anilistId: 3, name: 'S3' }])).toBe('https://two.jp/');
    expect(officialSite([{ anilistId: 1, name: 'S1' }])).toBeUndefined();
  });
});

describe('withAnnouncedSeasons', () => {
  const NOW = '2026-12-08T00:00:00Z';
  const ev = (over: Partial<ReleaseEvent>): ReleaseEvent => ({ id: 'x', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', window: { precision: 'TBA' }, status: 'ANNOUNCED', evidenceIds: ['ev-tmdb-tv-1'], updatedAt: NOW, ...over });
  const seed = (events: ReleaseEvent[]): Seed => ({
    fictional: false, anime: [{ id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example' }, format: 'TV' }], events,
    evidence: [{ id: 'ev-tmdb-tv-1', sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/1', claim: 'x', observedAt: NOW, confidence: 'SECONDARY', rightsStatus: 'APPROVED' }],
  });
  const seasons: AniSeason[] = [
    { anilistId: 1, name: 'Season 1', status: 'FINISHED', start: { year: 2016 } },
    { anilistId: 5, name: 'Golden Land Arc', status: 'NOT_YET_RELEASED', start: { year: 2027, month: 10 } },
  ];

  it('reads season numbers from names, and none from arc names', () => {
    expect([seasonNumberOf('Season 5'), seasonNumberOf('5th Season'), seasonNumberOf('2nd season'), seasonNumberOf('Golden Land Arc'), seasonNumberOf('Season 2 Part 2')])
      .toEqual([5, 5, 2, undefined, undefined]);
    expect(seasonNumberOf('第3期')).toBe(3);
  });
  it('adds a not-yet-released season by name at AniList’s precision, replacing a dateless TMDB entry', () => {
    const out = withAnnouncedSeasons(seed([ev({ id: 'tmdb-tv-1-announced' })]), 'tmdb-tv-1', seasons, NOW);
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ id: 'tmdb-tv-1-al-5', seasonName: 'Golden Land Arc', episode: 1, window: { precision: 'MONTH', year: 2027, month: 10 }, status: 'ANNOUNCED', evidenceIds: ['ev-anilist-5'] });
    expect(out.evidence.at(-1)).toMatchObject({ sourceName: 'AniList', url: 'https://anilist.co/anime/5', claim: 'Golden Land Arc listed as not yet released, starting Oct 2027' });
    expect(seedProblems(out)).toEqual([]);
  });
  it('leaves a season TMDB or MyAnimeList already announces, and skips stale dates', () => {
    const numbered: AniSeason[] = [{ anilistId: 6, name: '5th Season', status: 'NOT_YET_RELEASED' }];
    const mal = seed([ev({ id: 'tmdb-tv-1-s5-mal', season: 5, episode: 1, window: { precision: 'YEAR', year: 2027 } })]);
    expect(withAnnouncedSeasons(mal, 'tmdb-tv-1', numbered, NOW)).toBe(mal);
    const premiere = seed([ev({ id: 'tmdb-tv-1-s2-premiere', season: 2, episode: 1, window: { precision: 'DAY', localDate: '2027-04-05', timezone: 'Asia/Tokyo' }, status: 'SCHEDULED' })]);
    expect(withAnnouncedSeasons(premiere, 'tmdb-tv-1', seasons, NOW)).toBe(premiere);
    const stale: AniSeason[] = [{ anilistId: 7, name: 'Season 2', status: 'NOT_YET_RELEASED', start: { year: 2026, month: 10 } }];
    expect(withAnnouncedSeasons(seed([]), 'tmdb-tv-1', stale, NOW).events).toEqual([]);
    const tba = withAnnouncedSeasons(seed([]), 'tmdb-tv-1', numbered, NOW).events[0];
    expect(tba).toMatchObject({ season: 5, window: { precision: 'TBA' } });
  });
});

// ---- AniList's upcoming list. Hand-written entries shaped like AniList media; not real AniList content.
const upcomingEntry = (over: object = {}) => ({
  id: 50, season: 'FALL', seasonYear: 2027, startDate: { year: 2027, month: null, day: null },
  title: { english: 'Example Warriors Season 3', romaji: 'Reigai Senshi 3rd Season', native: null },
  relations: { edges: [
    { relationType: 'SPIN_OFF', node: { format: 'ONA', title: { english: 'Example Shorts' } } },
    { relationType: 'PREQUEL', node: { format: 'TV', title: { english: 'Example Warriors Season 2', romaji: 'Reigai Senshi 2nd Season' },
      relations: { edges: [{ relationType: 'PREQUEL', node: { format: 'TV', title: { english: 'Example Warriors', romaji: 'Reigai Senshi' } } }] } } },
  ] },
  ...over,
});

describe('upcoming sequels', () => {
  it('splits season suffixes, up to two', () => {
    expect(splitSeasonSuffix('Example Season 2 Part 2')).toEqual({ base: 'Example', suffix: 'Season 2 Part 2' });
    expect(splitSeasonSuffix('[Example] Final Season')).toEqual({ base: '[Example]', suffix: 'Final Season' });
    expect(splitSeasonSuffix('Example: Golden Arc')).toEqual({ base: 'Example: Golden Arc', suffix: '' });
    expect(splitSeasonSuffix('Season 2')).toEqual({ base: 'Season 2', suffix: '' });
  });
  it('keeps sequels with their series titles and AniList’s broadcast season', () => {
    const u = parseUpcoming(upcomingEntry());
    expect(u?.seriesTitles).toEqual(['Example Warriors', 'Reigai Senshi']); // the earliest season's titles first
    expect(u?.season).toEqual({ anilistId: 50, name: '', status: 'NOT_YET_RELEASED', start: { year: 2027 }, quarter: { year: 2027, season: 'FALL' } });
    expect(parseUpcoming(upcomingEntry({ relations: { edges: [] } }))).toBeNull(); // "Season 3" of nothing: unusable
    expect(parseUpcoming(upcomingEntry({ id: -1 }))).toBeNull();
  });
  const source = (node: object) => ({ relations: { edges: [{ relationType: 'SOURCE', node: { type: 'MANGA', format: 'MANGA', ...node } }] } });
  const fresh = (over: object = {}) => upcomingEntry({ title: { english: 'Example Hunter', romaji: 'Reigai Hunter' }, relations: { edges: [] }, ...over });
  it('keeps new series and films with their list count and MAL entry', () => {
    expect(parseUpcoming(fresh({ idMal: 7, popularity: 900 }))).toMatchObject({ isNew: true, malId: 7, fans: 900, seriesTitles: ['Example Hunter', 'Reigai Hunter'] });
    const film = parseUpcoming(fresh({ format: 'MOVIE', popularity: 'many' }));
    expect(film).toMatchObject({ isFilm: true });
    expect(film?.isNew ?? film?.fans).toBeUndefined();
  });
  it('calls a title a manhwa adaptation only when AniList links a Korean comic as its source', () => {
    expect(parseUpcoming(fresh(source({ countryOfOrigin: 'KR' })))?.manhwa).toBe(true);
    expect(parseUpcoming(fresh(source({ countryOfOrigin: 'JP' })))?.manhwa).toBeUndefined();
    expect(parseUpcoming(fresh(source({ countryOfOrigin: 'KR', format: 'NOVEL' })))?.manhwa).toBeUndefined();
  });
  it('adds a new series’ start only to a title that has not aired and has no date', () => {
    const NOW = '2026-12-08T00:00:00Z';
    const anime = { id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example Hunter' }, format: 'TV' as const };
    const seed: Seed = { fictional: false, events: [], evidence: [], anime: [anime] };
    const list = [parseUpcoming(fresh())!];
    const out = withUpcomingSequels(seed, list, NOW);
    expect(out.events).toEqual([expect.objectContaining({ season: 1, window: { precision: 'SEASON', year: 2027, season: 'FALL' } })]);
    expect(withUpcomingSequels(out, list, NOW)).toBe(out); // already dated
    const old: Seed = { ...seed, anime: [{ ...anime, aired: true }] };
    expect(withUpcomingSequels(old, list, NOW)).toBe(old);
  });
  it('finds the series through a film between seasons (Season 2 -> film -> Season 3)', () => {
    const u = parseUpcoming(upcomingEntry({ relations: { edges: [
      { relationType: 'PREQUEL', node: { format: 'MOVIE', title: { english: 'Example Warriors the Movie' },
        relations: { edges: [{ relationType: 'PREQUEL', node: { format: 'TV', title: { english: 'Example Warriors Season 2', romaji: 'Reigai Senshi 2nd Season' } } }] } } },
    ] } }));
    expect(u?.seriesTitles).toEqual(['Example Warriors', 'Reigai Senshi']);
  });
  it('names the sequel by what follows the series title, else by its suffix', () => {
    const u = parseUpcoming(upcomingEntry())!;
    expect(sequelName(u, ['Example Warriors'])).toBe('Season 3');
    expect(sequelName(u, ['EXAMPLE-WARRIORS'])).toBe('Season 3'); // no shared prefix: the suffix
  });
  it('adds the sequel to its one matching TV series at the most precise window AniList gives', () => {
    const NOW = '2026-12-08T00:00:00Z';
    const seed: Seed = { fictional: false, events: [], evidence: [], anime: [
      { id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example Warriors' }, format: 'TV' },
      { id: 'tmdb-movie-2', slug: 'tmdb-movie-2', titles: { en: 'Example Warriors' }, format: 'MOVIE' },
    ] };
    const out = withUpcomingSequels(seed, [parseUpcoming(upcomingEntry())!], NOW);
    expect(out.events).toEqual([expect.objectContaining({ animeId: 'tmdb-tv-1', season: 3, window: { precision: 'SEASON', year: 2027, season: 'FALL' } })]);
    expect(seedProblems(out)).toEqual([]);
    const twoSeries: Seed = { ...seed, anime: [...seed.anime, { id: 'tmdb-tv-3', slug: 'tmdb-tv-3', titles: { en: 'Reigai Senshi' }, format: 'TV' }] };
    expect(withUpcomingSequels(twoSeries, [parseUpcoming(upcomingEntry())!], NOW)).toBe(twoSeries); // ambiguous: left out
  });
  it('reads two pages of the upcoming list, series and films in the same requests', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ data: { Page: { media: [upcomingEntry()] }, later: { media: [fresh({ id: 52 })] }, films: { media: [fresh({ id: 51, format: 'MOVIE' })] } } })));
    expect((await fetchAniListUpcoming(fetchImpl as unknown as typeof fetch)).map((u) => u.season.anilistId)).toEqual([50, 52, 51]);
    const asked = fetchImpl.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)).variables);
    expect(asked).toEqual([{ page: 1, later: 3 }, { page: 2, later: 4 }]); // four pages of series in two requests
  });
});

describe('announced-season fixes', () => {
  const NOW = '2026-12-08T00:00:00Z';
  it('turns the TMDB episode on a season’s first day into its premiere, and adds a later season beside the weekly episode', () => {
    const seed: Seed = { fictional: false, anime: [{ id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example' }, format: 'TV' }], evidence: [], events: [
      { id: 'tmdb-tv-1-s1e25', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', episode: 25, window: { precision: 'DAY', localDate: '2027-01-10', timezone: 'Asia/Tokyo' }, status: 'SCHEDULED', evidenceIds: [], updatedAt: NOW },
    ] };
    const arc: AniSeason = { anilistId: 9, name: 'Final Exam Arc', status: 'NOT_YET_RELEASED', start: { year: 2027, month: 1, day: 10 } };
    const out = withAnnouncedSeasons(seed, 'tmdb-tv-1', [arc], NOW);
    expect(out.events).toEqual([{ ...seed.events[0], season: undefined, seasonName: 'Final Exam Arc', episode: 1, evidenceIds: ['ev-anilist-9'] }]);
    expect(withAnnouncedSeasons(out, 'tmdb-tv-1', [arc], NOW)).toBe(out); // a title page applies it again: no change
    expect(withAnnouncedSeasons(seed, 'tmdb-tv-1', [{ ...arc, start: { year: 2027, month: 1, day: 3 } }], NOW)).toBe(seed); // a week off: an ordinary episode
    expect(withAnnouncedSeasons(seed, 'tmdb-tv-1', [{ ...arc, start: { year: 2027, month: 1 } }], NOW)).toBe(seed); // only a month: not enough to say
    expect(withAnnouncedSeasons(seed, 'tmdb-tv-1', [{ ...arc, status: 'RELEASING' }], NOW)).toBe(seed);
    expect(withAnnouncedSeasons(seed, 'tmdb-tv-1', [{ ...arc, start: { year: 2027, month: 10 } }], NOW).events).toHaveLength(2); // later: added
  });
  it('names a sequel from English or romaji, never the Japanese title', () => {
    const u = parseUpcoming(upcomingEntry({ title: { english: null, romaji: 'Reigai Senshi 3rd Season', native: '例外戦士 第3期' } }))!;
    expect(sequelName(u, ['Example Warriors', '例外戦士'])).toBe('3rd Season');
    expect(u.seriesTitles).toContain('例外戦士 第3期'); // still used for matching
  });
});

describe('ratings', () => {
  it('reads AniList’s mean score as out of 10 with its number of ratings', () => {
    const scored = media({ meanScore: 81, stats: { scoreDistribution: [{ amount: 300 }, { amount: 18 }, { amount: -5 }] } });
    expect(pickCharacters(page(scored), ['Example Warriors'], 'TV')?.rating).toEqual({ average: 8.1, count: 318 });
    expect(pickCharacters(page(media({ meanScore: 0, stats: { scoreDistribution: [{ amount: 9 }] } })), ['Example Warriors'], 'TV')?.rating).toBeUndefined();
  });
  it('combines sources weighted by their number of ratings, and needs 20 in all', () => {
    expect(combinedRating({ average: 8, count: 100 }, { average: 6, count: 300 })).toEqual({ average: 6.5, count: 400 });
    expect(combinedRating({ average: 8.123, count: 539 }, undefined)).toEqual({ average: 8.1, count: 539 });
    expect(combinedRating({ average: 9, count: 10 }, { average: 7, count: 9 })).toBeNull();
    expect(combinedRating(undefined, undefined)).toBeNull();
  });
});

describe('AniList by Wikidata ID', () => {
  it('takes the entry with that ID whatever its title, and asks AniList by ID', async () => {
    const renamed = media({ id: 42, title: { english: 'A Different Name', romaji: 'Betsu', native: null } });
    expect(pickCharacters(page(renamed), ['Example Warriors'], 'TV', 42)?.anilistId).toBe(42);
    expect(pickCharacters(page(renamed), ['Example Warriors'], 'TV')).toBeNull(); // by title it would not match
    expect(pickCharacters(page(renamed), ['Example Warriors'], 'MOVIE', 42)).toBeNull(); // still the same kind
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(page({ ...renamed, relations: { edges: [] } }))));
    expect((await fetchAniList(['Example Warriors'], 'TV', fetchImpl as unknown as typeof fetch, 42))?.anilistId).toBe(42);
    expect(JSON.parse(String((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body)).variables).toEqual({ id: 42 });
  });
});

describe('several AniList entries with the same title', () => {
  const same = (id: number, format: string) => ({ id, format, title: { romaji: 'Tanuki to Kitsune', native: 'タヌキとキツネ' } });
  const pick = (...media: unknown[]) => pickCharacters({ data: { Page: { media } } }, ['Tanuki and Kitsune', 'タヌキとキツネ'], 'TV')?.anilistId;
  it('takes the one made for TV over a web short, as TMDB files it as a TV series', () => {
    expect(pick(same(121802, 'ONA'), same(218011, 'TV_SHORT'))).toBe(218011);
  });
  it('still gives none when two TV series, or only web entries, share the title', () => {
    expect(pick(same(1, 'TV'), same(2, 'TV'))).toBeUndefined();
    expect(pick(same(1, 'ONA'), same(2, 'ONA'))).toBeUndefined();
  });
});
