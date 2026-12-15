import { countdownTarget } from './countdown';
import { describe, expect, it } from 'vitest';
import { seed } from './seed';
import { anticipated, daysUntil, genreCounts, heroSlides, manhwaAdaptations, pickFeatured, pinnedHighlight, releaseLabel, releaseType, upcomingHighlights } from './showcase';
import type { ReleaseEvent, Seed } from './types';

const NOW = '2026-11-16T03:00:00Z';
const copy = (): Seed => JSON.parse(JSON.stringify(seed));
const event = (window: ReleaseEvent['window'], extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({
  id: 'x', animeId: 'a-starfall', kind: 'TV_BROADCAST', window, status: 'SCHEDULED', evidenceIds: [], updatedAt: NOW, ...extra,
});

describe('pickFeatured', () => {
  it('keeps the editor’s pick while it is upcoming', () => {
    expect(pickFeatured(seed, NOW)).toMatchObject({ reason: 'EDITORIAL', item: { next: { id: 'e-starfall-ep5-jp' } } });
  });

  it('once the pick has passed, features what can count down: here an airing show’s next episode within a week', () => {
    const pick = pickFeatured(copy(), '2026-11-21T00:00:00Z', ['a-starfall']); // trending; its next is the Nov 21 streaming day
    expect(pick).toMatchObject({ reason: 'POPULARITY', item: { anime: { id: 'a-starfall' } } });
  });

  it('prefers a dated premiere over a more popular one with no date', () => {
    const s = copy();
    s.apexEventId = undefined;
    s.anime.find((a) => a.id === 'a-kitsune')!.popularity = 99; // TBA
    s.anime.find((a) => a.id === 'a-lantern')!.popularity = 1; // January 2027
    expect(pickFeatured(s, NOW)!.item.anime.id).not.toBe('a-kitsune');
  });

  it('returns null with nothing upcoming', () => {
    expect(pickFeatured({ ...seed, apexEventId: undefined, events: [] }, NOW)).toBeNull();
  });

  it('features only premieres that can count down when any can', () => {
    const s = copy();
    s.apexEventId = undefined;
    s.anime.find((a) => a.id === 'a-orchard-2')!.popularity = 99; // Fall 2027: no countdown
    s.anime.find((a) => a.id === 'a-lantern')!.popularity = 1;
    s.events.find((e) => e.id === 'e-lantern-ep1-jp')!.window = { precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' };
    expect(pickFeatured(s, NOW)!.item.anime.id).toBe('a-lantern');
    expect(heroSlides(s, NOW).map((h) => h.anime.id)).toEqual(['a-lantern']); // no Fall 2027; Starfall is not trending
    expect(heroSlides(s, NOW, ['a-starfall']).map((h) => h.anime.id)).toEqual(['a-starfall', 'a-lantern']); // airing and premieres alternate
  });

  it('leaves out an airing show whose next episode is more than a week away', () => {
    const s = copy();
    s.apexEventId = undefined;
    s.events.find((e) => e.id === 'e-starfall-ep5-jp')!.window = { precision: 'EXACT', instantUtc: '2026-12-01T15:15:00Z', timezone: 'Asia/Tokyo' };
    s.events = s.events.filter((e) => e.id !== 'e-starfall-ep5-in');
    s.events.find((e) => e.id === 'e-lantern-ep1-jp')!.window = { precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' };
    expect(heroSlides(s, NOW, ['a-starfall']).map((h) => h.anime.id)).toEqual(['a-lantern']); // trending, but too far off
  });
});

describe('heroSlides', () => {
  it('starts with the featured title, each title once, every slide able to count down, never more than asked', () => {
    const s = copy();
    s.events.find((e) => e.id === 'e-lantern-ep1-jp')!.window = { precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' };
    const slides = heroSlides(s, NOW, ['a-starfall']);
    expect(slides[0]!.anime.id).toBe(pickFeatured(s, NOW, ['a-starfall'])!.item.anime.id);
    expect(new Set(slides.map((h) => h.anime.id)).size).toBe(slides.length);
    expect(slides.every((h) => countdownTarget(h.next) !== null)).toBe(true);
    expect(heroSlides(s, NOW, ['a-starfall'], 1)).toHaveLength(1);
  });
  it('is empty with nothing upcoming', () => {
    expect(heroSlides({ ...seed, apexEventId: undefined, events: [] }, NOW)).toEqual([]);
  });
});

describe('pinnedHighlight', () => {
  it('gives a pinned title its soonest upcoming release, and nothing for an unknown or finished title', () => {
    expect(pinnedHighlight(seed, NOW, 'a-starfall')?.next.animeId).toBe('a-starfall');
    expect(pinnedHighlight(seed, NOW, 'no-such-title')).toBeNull();
    expect(pinnedHighlight({ ...seed, events: [] }, NOW, 'a-starfall')).toBeNull();
  });
});

describe('anticipated', () => {
  it('lists premieres only, most popular first, never weekly episodes', () => {
    const s = copy();
    s.anime.find((a) => a.id === 'a-paper-moon')!.popularity = 5;
    s.anime.find((a) => a.id === 'a-lantern')!.popularity = 50;
    const ids = anticipated(upcomingHighlights(s, NOW)).map((h) => h.anime.id);
    expect(ids.slice(0, 2)).toEqual(['a-lantern', 'a-paper-moon']);
    expect(ids).not.toContain('a-starfall'); // its next release is episode 5
  });
  it('ranks by how many fans list a title, with TMDB popularity only for titles on neither list', () => {
    const s = copy();
    Object.assign(s.anime.find((a) => a.id === 'a-paper-moon')!, { popularity: 0.5, anticipation: 2000 });
    Object.assign(s.anime.find((a) => a.id === 'a-kitsune')!, { popularity: 1, anticipation: 1000 });
    s.anime.find((a) => a.id === 'a-lantern')!.popularity = 999;
    expect(anticipated(upcomingHighlights(s, NOW)).map((h) => h.anime.id).slice(0, 3)).toEqual(['a-paper-moon', 'a-kitsune', 'a-lantern']);
  });
  it('lists only manhwa adaptations in their row, and none when there are none', () => {
    const s = copy();
    expect(manhwaAdaptations(upcomingHighlights(s, NOW))).toEqual([]);
    for (const a of s.anime) if (a.id === 'a-lantern' || a.id === 'a-starfall') a.manhwa = true; // Starfall only has episode 5 next
    expect(manhwaAdaptations(upcomingHighlights(s, NOW)).map((h) => h.anime.id)).toEqual(['a-lantern']);
  });
});

describe('releaseLabel', () => {
  it('never calls an episode TMDB counts on from season 1 "Season 1"', () => {
    const h = (e: Partial<ReleaseEvent>) => ({ anime: seed.anime[0]!, next: event({ precision: 'TBA' }, e), dateChanged: false });
    expect(releaseLabel(h({ season: 1, episode: 60 }))).toBe('Episode 60');
    expect(releaseLabel(h({ season: 2, episode: 5 }))).toBe('Season 2 · Episode 5');
  });
});

describe('releaseType', () => {
  const h = (e: ReleaseEvent, format?: 'MOVIE') => ({ anime: { ...seed.anime[0]!, format }, next: e, dateChanged: false });
  it('names films, new seasons and new series', () => {
    expect(releaseType(h(event({ precision: 'TBA' }), 'MOVIE'))).toBe('MOVIE');
    expect(releaseType(h(event({ precision: 'TBA' }, { season: 3, episode: 1 })))).toBe('NEW_SEASON');
    expect(releaseType(h(event({ precision: 'TBA' }, { episode: 1 })))).toBe('NEW_SERIES');
    expect(releaseType(h(event({ precision: 'TBA' }, { seasonName: 'Golden Land Arc', episode: 1 })))).toBe('NEW_SEASON'); // a season known by name
    expect(releaseType(h(event({ precision: 'TBA' }, { episode: 7 })))).toBeNull();
  });
});

describe('daysUntil', () => {
  it('counts a date-only release in the source’s zone, not the viewer’s', () => {
    // 16:00 UTC on Nov 16 is already Nov 17 in Tokyo, but still Nov 16 in Los Angeles.
    const e = event({ precision: 'DAY', localDate: '2026-11-20', timezone: 'Asia/Tokyo' });
    expect(daysUntil(e, '2026-11-16T16:00:00Z', 'America/Los_Angeles')).toBe(3);
  });

  it('counts an instant on the viewer’s calendar', () => {
    const e = event({ precision: 'EXACT', instantUtc: '2026-11-20T15:15:00Z' }); // Nov 21 in Tokyo, Nov 20 in India
    expect(daysUntil(e, NOW, 'Asia/Kolkata')).toBe(4);
    expect(daysUntil(e, NOW, 'Asia/Tokyo')).toBe(5);
  });

  it('crosses a month end and a leap day', () => {
    expect(daysUntil(event({ precision: 'DAY', localDate: '2028-03-01' }), '2028-02-28T12:00:00Z', 'UTC')).toBe(2);
  });

  it('has no single day for months, seasons, years or TBA', () => {
    expect(daysUntil(event({ precision: 'MONTH', year: 2027, month: 1 }), NOW, 'UTC')).toBeNull();
    expect(daysUntil(event({ precision: 'TBA' }), NOW, 'UTC')).toBeNull();
  });
});

describe('genreCounts', () => {
  it('counts genres across titles, most common first', () => {
    const s = copy();
    s.anime.find((a) => a.id === 'a-lantern')!.genres = ['Drama', 'Fantasy'];
    expect(genreCounts(upcomingHighlights(s, NOW)).slice(0, 3)).toEqual([
      { genre: 'Fantasy', count: 2 }, { genre: 'Drama', count: 1 }, { genre: 'Sci-Fi', count: 1 }, // ties alphabetical
    ]);
  });
});

