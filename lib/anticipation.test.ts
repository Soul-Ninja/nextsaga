import { describe, expect, it } from 'vitest';
import type { AniUpcoming } from './anilist';
import { siteRatio, withAnticipation } from './anticipation';
import type { MalUpcoming } from './mal';
import type { Anime, Seed } from './types';

const mal = (id: number, title: string, fans: number | undefined, over: Partial<MalUpcoming> = {}): MalUpcoming =>
  ({ id, titles: [title], format: 'TV', season: 1, window: { precision: 'TBA' }, listed: 'no date yet', ...(fans && { fans }), ...over });
const ani = (malId: number | undefined, title: string, fans: number, over: Partial<AniUpcoming> = {}): AniUpcoming =>
  ({ season: { anilistId: 1000 + fans, name: '' }, ownTitles: [title], seriesTitles: [title], isNew: true, fans, ...(malId && { malId }), ...over });
const seedOf = (...anime: Array<Partial<Anime> & { title: string }>): Seed => ({
  fictional: false, events: [], evidence: [], anime: anime.map(({ title, ...a }, i) => ({ id: `t${i}`, slug: `t${i}`, titles: { en: title }, format: 'TV', ...a })),
});
const scores = (seed: Seed) => seed.anime.map((a) => a.anticipation);

describe('siteRatio', () => {
  it('is the median over titles on both lists, so one outlier does not set it', () => {
    expect(siteRatio([mal(1, 'A', 200), mal(2, 'B', 400), mal(3, 'C', 9000)], [ani(1, 'A', 100), ani(2, 'B', 200), ani(3, 'C', 10), ani(undefined, 'D', 5)])).toBe(2);
  });
  it('is 1 when nothing is on both', () => {
    expect(siteRatio([], [ani(undefined, 'A', 100)])).toBe(1);
  });
});

describe('withAnticipation', () => {
  it('averages the two sites on one scale, so neither wins by being bigger', () => {
    const lists = [[mal(1, 'A', 200), mal(2, 'B', 400), mal(3, 'C', 400)], [ani(1, 'A', 100), ani(2, 'B', 200), ani(3, 'C', 400)]] as const;
    expect(scores(withAnticipation(seedOf({ title: 'A' }, { title: 'B' }, { title: 'C' }), [...lists[0]], [...lists[1]]))).toEqual([200, 400, 600]);
  });
  it('uses the one site that lists a title, on the same scale, and scores nothing on neither', () => {
    const out = withAnticipation(seedOf({ title: 'Both' }, { title: 'Only MAL' }, { title: 'Only AniList' }, { title: 'Neither' }),
      [mal(1, 'Both', 300), mal(2, 'Only MAL', 500)], [ani(1, 'Both', 100), ani(undefined, 'Only AniList', 100)]);
    expect(scores(out)).toEqual([300, 500, 300, undefined]);
  });
  it('still ranks when one site is down', () => {
    expect(scores(withAnticipation(seedOf({ title: 'A' }), [], [ani(undefined, 'A', 70)]))).toEqual([70]);
    expect(scores(withAnticipation(seedOf({ title: 'A' }), [mal(1, 'A', 70)], []))).toEqual([70]);
  });
  it('never gives a remake’s count to the old show or a film’s to the series', () => {
    const seed = seedOf({ title: 'A', aired: true }, { title: 'A' }, { title: 'A', format: 'MOVIE' });
    expect(scores(withAnticipation(seed, [mal(1, 'A', 50)], []))).toEqual([undefined, 50, undefined]);
    expect(scores(withAnticipation(seed, [mal(1, 'A', 50, { format: 'MOVIE' })], []))).toEqual([undefined, undefined, 50]);
  });
  it('skips an entry that fits two titles', () => {
    expect(scores(withAnticipation(seedOf({ title: 'A' }, { title: 'A' }), [mal(1, 'A', 50)], []))).toEqual([undefined, undefined]);
  });
  it('takes AniList’s word that an arc-named MAL entry is a sequel, and leaves out parts it cannot place', () => {
    const seed = seedOf({ title: 'A', aired: true });
    expect(scores(withAnticipation(seed, [mal(1, 'A: Golden Arc', 80)], [ani(1, 'A', 40, { isNew: undefined })]))).toEqual([80]);
    expect(scores(withAnticipation(seedOf({ title: 'A' }), [mal(1, 'A', 80, { season: 0 })], []))).toEqual([undefined]);
  });
  it('marks manhwa adaptations and keeps TMDB’s own mark', () => {
    const out = withAnticipation(seedOf({ title: 'A' }, { title: 'B', manhwa: true }, { title: 'C' }), [], [ani(undefined, 'A', 5, { manhwa: true }), ani(undefined, 'B', 5), ani(undefined, 'C', 5)]);
    expect(out.anime.map((a) => a.manhwa)).toEqual([true, true, undefined]);
  });
});
