import { describe, expect, it } from 'vitest';
import { emptySnapshot, parseSnapshot, updateSnapshot, withHistory } from './history';
import type { ReleaseEvent, Seed } from './types';
import { seedProblems } from './validate';

const T1 = '2026-11-20T00:00:00Z';
const T2 = '2026-11-20T06:00:00Z';
const event = (localDate: string): ReleaseEvent => ({
  id: 'tmdb-tv-1-s1e8', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', episode: 8, region: 'JP', status: 'SCHEDULED',
  window: { precision: 'DAY', localDate, timezone: 'Asia/Tokyo' }, evidenceIds: ['ev-tmdb-tv-1'], updatedAt: T1,
});
const seedWith = (...events: ReleaseEvent[]): Seed => ({
  fictional: false,
  anime: [{ id: 'tmdb-tv-1', slug: 'show-1', titles: { en: 'Show' }, format: 'TV' }],
  events,
  evidence: [{ id: 'ev-tmdb-tv-1', sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/1', claim: 'x', observedAt: T1, confidence: 'SECONDARY', rightsStatus: 'APPROVED' }],
});

describe('updateSnapshot', () => {
  it('records a first sighting without inventing a change', () => {
    const { snapshot, changes } = updateSnapshot(emptySnapshot(), seedWith(event('2026-11-27')), T1);
    expect(changes).toBe(0);
    expect(snapshot.events['tmdb-tv-1-s1e8']).toEqual({ window: event('2026-11-27').window, lastSeen: T1, history: [] });
  });

  it('keeps the old date when a release moves, and every earlier one after that', () => {
    let s = updateSnapshot(emptySnapshot(), seedWith(event('2026-11-27')), T1).snapshot;
    const moved = updateSnapshot(s, seedWith(event('2026-12-04')), T2);
    expect(moved.changes).toBe(1);
    expect(moved.snapshot.events['tmdb-tv-1-s1e8']!.history).toEqual([
      { changedAt: T2, previous: { precision: 'DAY', localDate: '2026-11-27', timezone: 'Asia/Tokyo' }, evidenceId: 'ev-tmdb-tv-1' },
    ]);
    s = updateSnapshot(moved.snapshot, seedWith(event('2026-12-11')), '2026-11-21T00:00:00Z').snapshot;
    expect(s.events['tmdb-tv-1-s1e8']!.history.map((h) => (h.previous as { localDate: string }).localDate)).toEqual(['2026-11-27', '2026-12-04']);
  });

  it('is safe to run twice and ignores key order', () => {
    const first = updateSnapshot(emptySnapshot(), seedWith(event('2026-11-27')), T1).snapshot;
    const reordered = { ...event('2026-11-27'), window: { timezone: 'Asia/Tokyo', localDate: '2026-11-27', precision: 'DAY' as const } };
    expect(updateSnapshot(first, seedWith(reordered), T2).changes).toBe(0);
  });

  it('keeps missing releases for 30 days, then drops them', () => {
    const s = updateSnapshot(emptySnapshot(), seedWith(event('2026-11-27')), T1).snapshot;
    expect(updateSnapshot(s, seedWith(), '2026-12-15T00:00:00Z').snapshot.events['tmdb-tv-1-s1e8']).toBeDefined();
    expect(updateSnapshot(s, seedWith(), '2026-12-21T00:00:00Z').snapshot.events['tmdb-tv-1-s1e8']).toBeUndefined();
  });
});

describe('withHistory', () => {
  it('attaches stored changes so the schedule shows them, and stays valid', () => {
    const s = updateSnapshot(updateSnapshot(emptySnapshot(), seedWith(event('2026-11-27')), T1).snapshot, seedWith(event('2026-12-04')), T2).snapshot;
    const shown = withHistory(seedWith(event('2026-12-04')), s);
    expect(shown.events[0]!.history).toHaveLength(1);
    expect(seedProblems(shown)).toEqual([]);
  });

  it('drops history that points at evidence the schedule no longer has', () => {
    const s = parseSnapshot({ version: 1, events: { 'tmdb-tv-1-s1e8': { window: event('2026-12-04').window, lastSeen: T2,
      history: [{ changedAt: T2, previous: event('2026-11-27').window, evidenceId: 'ev-gone' }] } } });
    expect(withHistory(seedWith(event('2026-12-04')), s).events[0]!.history).toBeUndefined();
  });
});

describe('parseSnapshot', () => {
  it('treats anything unexpected as empty', () => {
    expect(parseSnapshot(null)).toEqual(emptySnapshot());
    expect(parseSnapshot({ version: 2, events: {} })).toEqual(emptySnapshot());
    expect(parseSnapshot({ version: 1, events: [] })).toEqual(emptySnapshot());
    expect(Object.keys(parseSnapshot({ version: 1, events: { a: { window: {}, lastSeen: T1, history: [] }, b: 'junk' } }).events)).toEqual(['a']);
  });
});

describe('a date gaining its time zone', () => {
  it('is not recorded as a date change', async () => {
    const { updateSnapshot } = await import('./history');
    const ev = (window: import('./types').ReleaseWindow) => ({ id: 'm', animeId: 'a', kind: 'THEATRICAL_RELEASE' as const, window, status: 'SCHEDULED' as const, evidenceIds: ['e'], updatedAt: 'x' });
    const before = { version: 1 as const, events: { m: { window: { precision: 'DAY' as const, localDate: '2027-03-12' }, lastSeen: '2026-12-01T00:00:00Z', history: [] } } };
    const seed = { fictional: false, anime: [], evidence: [], events: [ev({ precision: 'DAY', localDate: '2027-03-12', timezone: 'Asia/Tokyo' })] };
    expect(updateSnapshot(before, seed, '2026-12-12T00:00:00Z').changes).toBe(0);
  });
});

describe('when a release joined the schedule', () => {
  const ev = (id: string) => ({ id, animeId: 'a', kind: 'TV_BROADCAST' as const, window: { precision: 'TBA' as const }, status: 'ANNOUNCED' as const, evidenceIds: ['e'], updatedAt: 'x' });
  const seed = (...ids: string[]) => ({ fictional: false, anime: [], evidence: [], events: ids.map(ev) });
  it('is recorded for a newcomer only, not for everything in the first snapshot', () => {
    const first = updateSnapshot(emptySnapshot(), seed('old'), '2026-12-01T00:00:00Z').snapshot;
    expect(first.events.old!.firstSeen).toBeUndefined();
    const second = updateSnapshot(first, seed('old', 'new'), '2026-12-02T00:00:00Z').snapshot;
    const third = updateSnapshot(second, seed('old', 'new'), '2026-12-03T00:00:00Z').snapshot;
    expect([third.events.old!.firstSeen, third.events.new!.firstSeen]).toEqual([undefined, '2026-12-02T00:00:00Z']);
    expect(withHistory(seed('new'), third).events[0]!.firstSeen).toBe('2026-12-02T00:00:00Z');
  });
});

