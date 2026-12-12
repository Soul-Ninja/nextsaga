import { describe, expect, it, vi } from 'vitest';
import { fetchMalShows, filmTitles, fetchMalUpcoming, matchShow, parseMalNode, parseMalUpcoming, slotInstant, withBroadcastTimes, withUpcomingSeasons, type MalShow } from './mal';
import type { Seed } from './types';
import { seedProblems } from './validate';

// Hand-written payloads shaped like MAL API v2 responses; not real MAL content.
const node = (over: object = {}) => ({
  id: 5, title: 'Reigai Senshi', media_type: 'tv',
  alternative_titles: { en: 'Example Warriors', ja: '例外戦士', synonyms: ['ReiSen'] },
  broadcast: { day_of_the_week: 'saturday', start_time: '01:28' }, ...over,
});
const show = (over: Partial<MalShow> = {}): MalShow => ({ id: 5, titles: ['Reigai Senshi', 'Example Warriors', '例外戦士'], day: 'saturday', time: '01:28', ...over });

describe('parseMalNode', () => {
  it('keeps titles and the weekly slot', () => {
    expect(parseMalNode(node())).toEqual({ id: 5, titles: ['Reigai Senshi', 'Example Warriors', '例外戦士', 'ReiSen'], day: 'saturday', time: '01:28' });
  });
  it('rejects films, missing or malformed slots and bad ids', () => {
    expect(parseMalNode(node({ media_type: 'movie' }))).toBeNull();
    expect(parseMalNode(node({ broadcast: undefined }))).toBeNull();
    expect(parseMalNode(node({ broadcast: { day_of_the_week: 'other', start_time: '01:28' } }))).toBeNull();
    expect(parseMalNode(node({ broadcast: { day_of_the_week: 'saturday', start_time: '25:30' } }))).toBeNull();
    expect(parseMalNode(node({ id: -1 }))).toBeNull();
    expect(parseMalNode('nonsense')).toBeNull();
  });
});

describe('slotInstant', () => {
  it('converts a Japan slot on the same weekday to UTC', () => {
    expect(slotInstant('2026-11-21', { day: 'saturday', time: '22:00' })).toBe('2026-11-21T13:00:00Z'); // Sat 22:00 JST
  });
  it('moves a late-night slot listed under the previous evening to the next day', () => {
    expect(slotInstant('2026-11-20', { day: 'saturday', time: '01:28' })).toBe('2026-11-20T16:28:00Z'); // Sat 01:28 JST
  });
  it('refuses a slot on any other weekday instead of guessing', () => {
    expect(slotInstant('2026-11-20', { day: 'monday', time: '22:00' })).toBeNull();
    expect(slotInstant('2026-11-20', { day: 'saturday', time: '20:00' })).toBeNull(); // next day but not late-night
  });
});

describe('matchShow', () => {
  it('matches exactly across case, width and punctuation in any listed language', () => {
    expect(matchShow(['EXAMPLE warriors!'], [show()])?.id).toBe(5);
    expect(matchShow(['例外戦士'], [show()])?.id).toBe(5);
  });
  it('returns nothing for no match or more than one match', () => {
    expect(matchShow(['Something Else'], [show()])).toBeNull();
    expect(matchShow(['Example Warriors'], [show(), show({ id: 6 })])).toBeNull();
  });
});

describe('withBroadcastTimes', () => {
  const NOW = '2026-11-18T00:00:00Z';
  const base: Seed = {
    fictional: false,
    anime: [
      { id: 'tmdb-tv-1', slug: 'example-warriors-1', titles: { en: 'Example Warriors', ja: '例外戦士' }, format: 'TV' },
      { id: 'tmdb-tv-2', slug: 'unknown-show-2', titles: { en: 'Unknown Show' }, format: 'TV' },
    ],
    events: [
      { id: 'tmdb-tv-1-s1e7', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', episode: 7, region: 'JP', status: 'SCHEDULED',
        window: { precision: 'DAY', localDate: '2026-11-20', timezone: 'Asia/Tokyo' }, evidenceIds: ['ev-tmdb-tv-1'], updatedAt: NOW },
      { id: 'tmdb-tv-2-s1e3', animeId: 'tmdb-tv-2', kind: 'TV_BROADCAST', episode: 3, region: 'JP', status: 'SCHEDULED',
        window: { precision: 'DAY', localDate: '2026-11-20', timezone: 'Asia/Tokyo' }, evidenceIds: ['ev-tmdb-tv-2'], updatedAt: NOW },
    ],
    evidence: ['ev-tmdb-tv-1', 'ev-tmdb-tv-2'].map((id) => ({
      id, sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/1', claim: 'x', observedAt: NOW, confidence: 'SECONDARY' as const, rightsStatus: 'APPROVED' as const,
    })),
  };

  it('gives a matched show an expected time with MAL evidence and leaves the rest untouched', () => {
    const seed = withBroadcastTimes(base, [show()], NOW);
    expect(seed.events[0]).toMatchObject({
      window: { precision: 'EXACT', instantUtc: '2026-11-20T16:28:00Z', timezone: 'Asia/Tokyo' }, expectedTime: true,
      evidenceIds: ['ev-tmdb-tv-1', 'ev-mal-5'],
    });
    expect(seed.events[1]).toEqual(base.events[1]);
    expect(seed.evidence.find((e) => e.id === 'ev-mal-5')).toMatchObject({ sourceName: 'MyAnimeList', claim: 'Weekly broadcast slot: Saturdays 01:28 JST' });
    expect(seedProblems(seed)).toEqual([]);
  });

  it('changes nothing when the weekday does not fit', () => {
    expect(withBroadcastTimes(base, [show({ day: 'tuesday', time: '23:00' })], NOW).events).toEqual(base.events);
  });
});

describe('fetchMalShows', () => {
  it('sends the client id header, asks for airing and two seasons, and merges duplicates', async () => {
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      urls.push(url);
      expect((init.headers as Record<string, string>)['X-MAL-CLIENT-ID']).toBe('client-123');
      return new Response(JSON.stringify({ data: [{ node: node() }, { node: node({ id: 9, broadcast: null }) }] }));
    });
    const shows = await fetchMalShows('client-123', '2026-11-18T00:00:00Z', fetchImpl as unknown as typeof fetch);
    expect(shows.map((s) => s.id)).toEqual([5]);
    expect(urls.map((u) => new URL(u).pathname)).toEqual(['/v2/anime/ranking', '/v2/anime/season/2026/fall', '/v2/anime/season/2027/winter']);
  });
});

// ---- Announced sequels. Hand-written payloads shaped like MAL's upcoming list.
const NOW = '2026-12-07T00:00:00Z';
const sequel = (over: object = {}) => ({
  id: 77, title: 'Reigai Senshi Season 2', media_type: 'tv', status: 'not_yet_aired', start_date: '2027',
  alternative_titles: { en: 'Example Warriors Season 2', ja: '例外戦士 Season 2' }, ...over,
});

describe('parseMalUpcoming', () => {
  it('keeps the series titles without the season suffix, English first, and a year-only start as YEAR', () => {
    expect(parseMalUpcoming(sequel(), NOW)).toEqual({
      id: 77, titles: ['Example Warriors', 'Reigai Senshi', '例外戦士'], format: 'TV', season: 2, window: { precision: 'YEAR', year: 2027 }, listed: '2027',
    });
  });
  it('uses exactly the precision MAL gives, never more', () => {
    const w = (over: object) => parseMalUpcoming(sequel(over), NOW)?.window;
    expect(w({ start_date: '2027-01-10' })).toEqual({ precision: 'DAY', localDate: '2027-01-10', timezone: 'Asia/Tokyo' });
    expect(w({ start_date: '2027-10', start_season: { year: 2027, season: 'fall' } })).toEqual({ precision: 'MONTH', year: 2027, month: 10 });
    expect(w({ start_date: '2027', start_season: { year: 2027, season: 'spring' } })).toEqual({ precision: 'SEASON', year: 2027, season: 'SPRING' });
    expect(w({ start_date: undefined })).toEqual({ precision: 'TBA' });
    expect(w({ start_date: '2027-13' })).toBeUndefined();
  });
  it('reads "3rd Season" too', () => {
    expect(parseMalUpcoming(sequel({ title: 'Reigai Senshi 3rd Season', alternative_titles: {} }), NOW)?.season).toBe(3);
  });
  it('keeps new series and films with how many users list them', () => {
    const fresh = { title: 'Reigai Senshi', alternative_titles: { en: 'Example Warriors' }, num_list_users: 4321 };
    expect(parseMalUpcoming(sequel(fresh), NOW)).toMatchObject({ titles: ['Example Warriors', 'Reigai Senshi'], format: 'TV', season: 1, fans: 4321 });
    expect(parseMalUpcoming(sequel({ ...fresh, media_type: 'movie' }), NOW)).toMatchObject({ format: 'MOVIE', season: 1 });
    for (const num_list_users of [undefined, -1, 0, '9', Number.NaN]) expect(parseMalUpcoming(sequel({ ...fresh, num_list_users }), NOW)?.fans).toBeUndefined();
  });
  it('does not take a later season or part for a new series', () => {
    for (const title of ['Reigai Senshi Season 3 Part 2', 'Reigai Senshi Season 2: Umi-hen', 'Reigai Senshi Final Season', '例外戦士 第3期 第2クール'])
      expect(parseMalUpcoming(sequel({ title, alternative_titles: {} }), NOW)?.season).toBe(0);
  });
  it('writes a film’s number the one way, whole titles otherwise unchanged', () => {
    expect(filmTitles(['Example Castle II'])).toContain('Example Castle 2');
    expect(filmTitles(['Example Castle Part 2'])).toContain('Example Castle 2');
    expect(filmTitles(['Example Castle'])).toEqual(['Example Castle']);
  });
  it('rejects aired shows, other formats, past dates and titles that disagree on the season', () => {
    expect(parseMalUpcoming(sequel({ media_type: 'music' }), NOW)).toBeNull();
    expect(parseMalUpcoming(sequel({ status: 'currently_airing' }), NOW)).toBeNull();
    expect(parseMalUpcoming(sequel({ start_date: '2026-11' }), NOW)).toBeNull();
    expect(parseMalUpcoming(sequel({ alternative_titles: { en: 'Example Warriors Season 3' } }), NOW)).toBeNull();
    expect(parseMalUpcoming('nonsense', NOW)).toBeNull();
  });
});

describe('fetchMalUpcoming', () => {
  it('makes one request, asks for the list counts and keeps sequels and new series', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ data: [{ node: sequel() }, { node: sequel({ id: 78, title: 'New Show', alternative_titles: {} }) }] })));
    const found = await fetchMalUpcoming('client', NOW, fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String((fetchImpl.mock.calls[0] as unknown as [string])[0])).toContain('num_list_users');
    expect(found.map((u) => [u.id, u.season])).toEqual([[77, 2], [78, 1]]);
  });
});

describe('withUpcomingSeasons', () => {
  const upcoming = [parseMalUpcoming(sequel(), NOW)!];
  const base: Seed = {
    fictional: false,
    anime: [{ id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Example Warriors', ja: '例外戦士' }, format: 'TV' }],
    events: [{ id: 'tmdb-tv-1-announced', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', window: { precision: 'TBA' }, status: 'ANNOUNCED', evidenceIds: ['ev-tmdb-tv-1'], updatedAt: NOW }],
    evidence: [{ id: 'ev-tmdb-tv-1', sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/1', claim: 'x', observedAt: NOW, confidence: 'SECONDARY', rightsStatus: 'APPROVED' }],
  };

  it('adds the season with MAL as its source, replacing a dateless TMDB entry', () => {
    const out = withUpcomingSeasons(base, upcoming, NOW);
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ id: 'tmdb-tv-1-s2-mal', season: 2, episode: 1, window: { precision: 'YEAR', year: 2027 }, status: 'ANNOUNCED', evidenceIds: ['ev-mal-upcoming-77'] });
    expect(out.evidence.at(-1)).toMatchObject({ sourceName: 'MyAnimeList', url: 'https://myanimelist.net/anime/77', claim: 'Season 2 listed as not yet aired, starting 2027' });
    expect(seedProblems(out)).toEqual([]);
  });
  it('leaves TMDB alone when it already dates that season', () => {
    const dated: Seed = { ...base, events: [{ ...base.events[0]!, id: 'tmdb-tv-1-s2-premiere', season: 2, window: { precision: 'DAY', localDate: '2027-04-05', timezone: 'Asia/Tokyo' }, status: 'SCHEDULED' }] };
    expect(withUpcomingSeasons(dated, upcoming, NOW)).toBe(dated);
  });
  it('dates a new series that has not aired, and never an old show of the same name', () => {
    const fresh = [parseMalUpcoming(sequel({ title: 'Reigai Senshi', alternative_titles: { en: 'Example Warriors' } }), NOW)!];
    const out = withUpcomingSeasons(base, fresh, NOW);
    expect(out.events).toEqual([expect.objectContaining({ season: 1, episode: 1, window: { precision: 'YEAR', year: 2027 } })]);
    expect(out.evidence.at(-1)?.claim).toBe('Listed as not yet aired, starting 2027');
    expect(seedProblems(out)).toEqual([]);
    const old: Seed = { ...base, anime: [{ ...base.anime[0]!, aired: true }], events: [] };
    expect(withUpcomingSeasons(old, fresh, NOW)).toBe(old);
    expect(withUpcomingSeasons(base, [...fresh, { ...fresh[0]!, id: 78 }], NOW)).toBe(base); // two entries claim it
    const dated: Seed = { ...base, events: [{ ...base.events[0]!, episode: 1, window: { precision: 'DAY', localDate: '2027-04-05', timezone: 'Asia/Tokyo' }, status: 'SCHEDULED' }] };
    expect(withUpcomingSeasons(dated, fresh, NOW)).toBe(dated); // TMDB's own date wins
  });
  it('places a Korean title’s season in Korea, not Japan', () => {
    const korean: Seed = { ...base, anime: [{ ...base.anime[0]!, country: 'KR' }] };
    const [event] = withUpcomingSeasons(korean, [parseMalUpcoming(sequel({ start_date: '2027-01-10' }), NOW)!], NOW).events;
    expect(event).toMatchObject({ region: 'KR', window: { localDate: '2027-01-10', timezone: 'Asia/Seoul' } });
  });
  it('turns TMDB’s running episode number into the season premiere on the day MAL starts the season', () => {
    const upcoming2 = [parseMalUpcoming(sequel({ start_date: '2027-01-10' }), NOW)!];
    const weekly = (window: object): Seed => ({ ...base, events: [{ ...base.events[0]!, id: 'tmdb-tv-1-s1e25', season: 1, episode: 25, status: 'SCHEDULED', window: window as never }] });
    const day = weekly({ precision: 'DAY', localDate: '2027-01-10', timezone: 'Asia/Tokyo' });
    const out = withUpcomingSeasons(day, upcoming2, NOW);
    expect(out.events).toEqual([{ ...day.events[0], season: 2, episode: 1, evidenceIds: ['ev-tmdb-tv-1', 'ev-mal-upcoming-77'] }]); // one release, TMDB's date
    expect(seedProblems(out)).toEqual([]);
    const lateNight = weekly({ precision: 'EXACT', instantUtc: '2027-01-10T16:00:00Z', timezone: 'Asia/Tokyo' }); // 01:00 on the 11th in Japan
    expect(withUpcomingSeasons(lateNight, upcoming2, NOW).events).toEqual([expect.objectContaining({ id: 'tmdb-tv-1-s1e25', season: 2, episode: 1 })]);
    const other = withUpcomingSeasons(weekly({ precision: 'DAY', localDate: '2027-01-03', timezone: 'Asia/Tokyo' }), upcoming2, NOW).events;
    expect(other.map((e) => [e.id, e.episode])).toEqual([['tmdb-tv-1-s1e25', 25], ['tmdb-tv-1-s2-mal', 1]]); // a week earlier: still weekly
  });
  it('ignores films and unmatched titles', () => {
    const film: Seed = { ...base, anime: [{ ...base.anime[0]!, format: 'MOVIE' }] };
    expect(withUpcomingSeasons(film, upcoming, NOW)).toBe(film);
    const other: Seed = { ...base, anime: [{ ...base.anime[0]!, titles: { en: 'Something Else' } }] };
    expect(withUpcomingSeasons(other, upcoming, NOW)).toBe(other);
  });
});
