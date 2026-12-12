import { describe, expect, it } from 'vitest';
import type { NewsItem } from './news';
import { followedNext, newsFor, suggest, tastesOf } from './personal';
import { upcomingHighlights } from './showcase';
import type { Anime, ReleaseEvent, Seed } from './types';

const NOW = '2026-12-12T00:00:00Z';
const a = (id: string, tags: string[]): Anime => ({ id, slug: id, titles: { en: `Title ${id}` }, tags });
const e = (animeId: string, window: ReleaseEvent['window']): ReleaseEvent => ({ id: `e-${animeId}`, animeId, kind: 'TV_BROADCAST', episode: 1, window, status: 'ANNOUNCED', evidenceIds: [], updatedAt: NOW });
const seed: Seed = {
  fictional: false, evidence: [],
  anime: [a('x', ['Sports', 'School']), a('y', ['Sports', 'School', 'Drama']), a('z', ['Drama', 'School']), a('q', ['Horror'])],
  events: [e('x', { precision: 'YEAR', year: 2027 }), e('y', { precision: 'DAY', localDate: '2026-12-20' }), e('z', { precision: 'TBA' }), e('q', { precision: 'TBA' })],
};

describe('followedNext', () => {
  it('puts the soonest release first and titles with nothing announced last, even ones outside the schedule', () => {
    const out = followedNext(seed, ['gone', 'z', 'x', 'y'], { gone: { title: 'Gone', slug: 'gone' } }, NOW);
    expect(out.map((i) => i.anime.id)).toEqual(['y', 'x', 'z', 'gone']);
  });
});

describe('newsFor', () => {
  const n = (id: string, title: string, animeIds?: string[]): NewsItem => ({ id, status: 'REPORTED', category: 'ANIME', title, url: 'https://x', source: 's', publishedAt: NOW, ...(animeIds && { animeIds }) });
  it('finds stories by title ID, and by name for a followed title outside the schedule', () => {
    const news = [n('1', 'Something', ['x']), n('2', 'New Saga Gets Season 2'), n('3', 'Unrelated')];
    expect(newsFor(news, seed, ['x', 'ns'], { ns: { title: 'New Saga', slug: 'ns' } }).map((i) => i.id)).toEqual(['1', '2']);
    expect(newsFor(news, seed, [], {})).toEqual([]);
  });
});

describe('suggest', () => {
  const items = upcomingHighlights(seed, NOW);
  it('needs two shared tags, names the title it resembles, and skips what the visitor already has', () => {
    const out = suggest(items, tastesOf(seed, ['x'], {}, {}), new Set(['x']), 10);
    expect(out.map((p) => [p.item.anime.id, p.because, p.shared])).toEqual([['y', 'Title x', ['Sports', 'School']]]);
  });
  it('learns from lists and saved tags but not from dropped titles, and suggests nothing without a taste', () => {
    const saved = (shelf: 'watched' | 'dropped') => ({ old: { shelf, title: 'Old', slug: 'old', savedAt: NOW, tags: ['Drama', 'School'] } });
    expect(suggest(items, tastesOf(seed, [], {}, saved('watched')), new Set(), 10).map((p) => p.item.anime.id).sort()).toEqual(['y', 'z']);
    expect(suggest(items, tastesOf(seed, [], {}, saved('dropped')), new Set(), 10)).toEqual([]);
  });
});
