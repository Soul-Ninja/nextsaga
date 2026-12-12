import { describe, expect, it } from 'vitest';
import { fetchPerson, rankSimilar, titleTrivia, type TriviaInput } from './discovery';
import type { LinkedTitle } from './extras';
import { FACTS } from './triviaFacts';

const t = (n: number, title: string): LinkedTitle => ({ id: `tmdb-tv-${n}`, title, format: 'TV' });
const self = { id: 'tmdb-tv-1', titles: ['Black Clover', 'ブラッククローバー'], genres: ['Action & Adventure', 'Comedy'] };
const battle = (titles: LinkedTitle[]) => titles.map((x) => ({ ...x, genres: ['Action & Adventure', 'Comedy'] })); // the same kind of show
const magic = (titles: LinkedTitle[]) => ({ name: 'magic', total: 450, titles: battle(titles) });
const rivalry = (titles: LinkedTitle[]) => ({ name: 'rivalry', total: 50, titles: battle(titles) });
const fantasy = (titles: LinkedTitle[]) => ({ name: 'fantasy', total: 130, titles: battle(titles) });
const rec = (item: LinkedTitle, ...genres: string[]) => ({ ...item, genres });

describe('rankSimilar', () => {
  it('puts similar stories first, rare themes ahead, one per franchise, never the title itself', () => {
    const both = [t(1, 'Black Clover'), t(4, 'Naruto'), t(5, 'Naruto Shippuden')];
    const out = rankSimilar({ self, recommended: [], themes: [magic([...both, t(2, 'Fairy Tail')]), rivalry(both), fantasy([t(2, 'Fairy Tail')])] });
    expect(out.map((s) => [s.title, s.label, s.detail])).toEqual([['Naruto', 'Similar story', 'rivalry, magic'], ['Fairy Tail', 'Similar story', 'magic, fantasy']]);
  });
  it('does not call a different kind of show a similar story, however many themes match', () => {
    const romance = { ...t(30, 'Your Lie in April'), genres: ['Drama', 'Comedy'] };
    const themes = [{ name: 'rivalry', total: 50, titles: [romance] }, { name: 'friendship', total: 235, titles: [romance] }];
    expect(rankSimilar({ self, themes, recommended: [] })).toEqual([{ ...t(30, 'Your Lie in April'), label: 'Related themes', detail: 'rivalry, friendship' }]);
  });
  it('then the same creator, the same studio and broader matches, without repeats', () => {
    const out = rankSimilar({
      self, themes: [magic([t(2, 'Fairy Tail'), t(6, 'One Theme'), t(7, 'Unrelated')]), rivalry([t(2, 'Fairy Tail')])],
      creator: { name: 'Tabata', titles: [t(1, 'Black Clover'), t(13, '総集編 ブラッククローバー'), t(8, 'Hungry')] },
      studio: { name: 'Pierrot', titles: [t(8, 'Hungry'), t(9, 'Bleach')] },
      recommended: [rec(t(6, 'One Theme')), rec(t(10, 'Same Genres'), 'Comedy', 'Action & Adventure'), rec(t(11, 'One Genre'), 'Comedy')],
    });
    expect(out.map((s) => `${s.title}: ${s.label}, ${s.detail}`)).toEqual([
      'Fairy Tail: Similar story, rivalry, magic', 'Hungry: Same original creator, Tabata', 'Bleach: Same animation studio, Pierrot',
      'One Theme: Related theme, magic', 'Same Genres: Same genres, Comedy, Action & Adventure',
    ]);
  });
  it('leaves the studio out once there are enough similar stories', () => {
    const many = Array.from({ length: 9 }, (_, i) => t(20 + i, `Title ${String.fromCharCode(65 + i)}`));
    const out = rankSimilar({ self, recommended: [], themes: [magic(many), rivalry(many)], studio: { name: 'Pierrot', titles: [t(9, 'Bleach')] } });
    expect(out).toHaveLength(8);
    expect(out.every((s) => s.label === 'Similar story')).toBe(true);
  });
  it('stays empty rather than showing a recommendation nothing connects', () => {
    expect(rankSimilar({ self, themes: [], recommended: [rec(t(12, 'Random'), 'Drama')] })).toEqual([]);
  });
});

describe('titleTrivia', () => {
  const base: TriviaInput = { animeId: 'none', title: 'Black Clover', extras: { leads: [], crew: [] }, people: new Map(), studioTitles: [] };
  it('asks nothing without data', () => expect(titleTrivia(base)).toEqual([]));
  it('builds questions from credits, easiest first, leaving out the same franchise', () => {
    const out = titleTrivia({
      ...base,
      extras: { leads: [{ id: 5, name: 'Voice', character: 'Asta' }], director: { id: 6, name: 'Dir' }, studio: { id: 7, name: 'Pierrot' }, source: 'manga', crew: [{ role: 'Original creator', names: ['Tabata'] }] },
      people: new Map([
        [5, { voiced: [{ title: 'Black Clover: Film', character: 'Asta' }, { title: 'Cameo Film', character: 'Asta' }, { title: 'Fire Force', character: 'Shinra' }], directed: [], created: [] }],
        [6, { voiced: [], directed: ['Black Clover', 'Other Show'], created: [] }],
      ]),
      studioTitles: ['Naruto', 'Naruto Shippuden', 'Bleach'],
    });
    expect(out.map((i) => i.level)).toEqual(['Casual', 'Fan', 'Fan', 'Deep cut']);
    expect(out[0]!.a).toBe('An adaptation: it is based on a manga, with Tabata credited for the original work.');
    expect(out[1]!.a).toBe('Voice voices Asta, and is also credited as Shinra in Fire Force.');
    expect(out[2]!.a).toBe('Naruto and Bleach.');
    expect(out[3]!.a).toBe('Other Show.');
  });
  it('gives every hand-written fact a source', () => {
    for (const fact of Object.values(FACTS).flat()) expect(fact.source).toMatch(/^https:\/\//);
  });
});

describe('fetchPerson', () => {
  it('keeps recurring anime roles, best known first, and drops crowd parts and other shows', async () => {
    const c = (id: number, character: string, votes: number, extra = {}) => ({ id, name: `Show ${id}`, media_type: 'tv', original_language: 'ja', genre_ids: [16], vote_count: votes, episode_count: 24, character, ...extra });
    const body = { cast: [c(1, 'Small (voice)', 5), c(2, 'Big (voice)', 900), c(3, 'Various', 999), c(4, 'Guest', 999, { episode_count: 1 }), c(5, 'Live', 999, { genre_ids: [18] })], crew: [c(6, '', 10, { job: 'Comic Book' }), c(7, '', 10, { job: 'Producer' }), c(8, '', 10, { job: 'Director' }), c(9, '', 10, { job: 'Series Director' })] };
    const work = await fetchPerson('t', 1, (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch);
    expect(work).toEqual({ voiced: [{ title: 'Show 2', character: 'Big' }, { title: 'Show 1', character: 'Small' }], directed: ['Show 9'], created: [{ id: 'tmdb-tv-6', title: 'Show 6', format: 'TV' }] });
  });
});
