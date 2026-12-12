import { describe, expect, it } from 'vitest';
import { seed } from './seed';
import type { ReleaseEvent, Seed } from './types';
import { dateMoved, episodeLabel, isUpcoming, narrows, seasonFacts, shortWhere, upcomingFor, windowLabel } from './universe';

const NOW = '2026-11-16T03:00:00Z';
const nextId = (s: Seed, animeId: string, now = NOW) => upcomingFor(s, [animeId], now)[0]?.next?.id;

function withEvent(event: Partial<ReleaseEvent> & Pick<ReleaseEvent, 'id' | 'animeId' | 'window'>): Seed {
  const s: Seed = JSON.parse(JSON.stringify(seed));
  s.events.push({ kind: 'TV_BROADCAST', status: 'SCHEDULED', evidenceIds: ['ev-kitsune'], updatedAt: NOW, ...event });
  return s;
}

describe('upcomingFor', () => {
  it('picks the soonest remaining event', () => {
    expect(nextId(seed, 'a-starfall')).toBe('e-starfall-ep5-jp');
  });

  it('excludes exact events that have passed', () => {
    expect(nextId(seed, 'a-starfall', '2026-11-20T16:00:00Z')).toBe('e-starfall-ep5-in');
  });

  it('excludes day events before today (UTC) and aired events', () => {
    expect(nextId(seed, 'a-starfall', '2026-11-22T00:00:00Z')).toBeUndefined();
  });

  it('excludes vague windows that are already over', () => {
    expect(nextId(seed, 'a-paper-moon', '2028-01-02T00:00:00Z')).toBeUndefined();
    expect(nextId(seed, 'a-paper-moon', '2027-12-31T23:00:00Z')).toBe('e-paper-moon-jp');
  });

  it('sorts a future exact event before a later year-only event', () => {
    const s = withEvent({ id: 'x', animeId: 'a-paper-moon', window: { precision: 'EXACT', instantUtc: '2026-12-05T10:00:00Z' } });
    expect(nextId(s, 'a-paper-moon')).toBe('x');
  });

  it('sorts TBA last', () => {
    const s = withEvent({ id: 'y', animeId: 'a-kitsune', window: { precision: 'YEAR', year: 2028 } });
    expect(nextId(s, 'a-kitsune')).toBe('y');
  });

  it('skips unknown ids and keeps follow order', () => {
    expect(upcomingFor(seed, ['a-kitsune', 'nope', 'a-starfall'], NOW).map((i) => i.anime.id)).toEqual(['a-kitsune', 'a-starfall']);
  });

  it('leaves next undefined for a title with no events', () => {
    expect(upcomingFor(seed, ['a-orchard'], NOW)).toEqual([{ anime: seed.anime[2], next: undefined, dateChanged: false }]);
  });

  it('flags a changed date', () => {
    expect(upcomingFor(seed, ['a-lantern', 'a-starfall'], NOW).map((i) => i.dateChanged)).toEqual([true, false]);
  });
});

describe('windowLabel', () => {
  it('shows exact times in the viewer’s zone', () => {
    const w = { precision: 'EXACT', instantUtc: '2026-11-20T15:15:00Z' } as const;
    expect(windowLabel(w, 'Asia/Kolkata')).toBe('Fri, Nov 20, 2026, 8:45 PM');
    expect(windowLabel(w, 'America/Los_Angeles')).toBe('Fri, Nov 20, 2026, 7:15 AM');
  });

  it('never adds precision the source did not give', () => {
    expect(windowLabel({ precision: 'DAY', localDate: '2026-11-21' }, 'America/Los_Angeles')).toBe('Sat, Nov 21, 2026');
    expect(windowLabel({ precision: 'MONTH', year: 2027, month: 1 }, 'Asia/Kolkata')).toBe('January 2027');
    expect(windowLabel({ precision: 'SEASON', year: 2027, season: 'FALL' }, 'Asia/Kolkata')).toBe('Fall 2027');
    expect(windowLabel({ precision: 'YEAR', year: 2027 }, 'Asia/Kolkata')).toBe('2027');
    expect(windowLabel({ precision: 'TBA' }, 'Asia/Kolkata')).toBe('Release date TBA');
  });
});

describe('compact list labels', () => {
  const base = { id: 'e', animeId: 'a', window: { precision: 'TBA' as const }, status: 'SCHEDULED' as const, evidenceIds: [], updatedAt: '2026-12-06T00:00:00Z' };
  it('shortens a broadcast but keeps its country, and never implies worldwide', () => {
    expect(shortWhere({ ...base, kind: 'TV_BROADCAST', region: 'JP', platform: 'TV Tokyo' })).toBe('TV in Japan · TV Tokyo');
    expect(shortWhere({ ...base, kind: 'TV_BROADCAST' })).toBe('TV in region unknown');
    expect(shortWhere({ ...base, kind: 'THEATRICAL_RELEASE', region: 'IN' })).toBe('Cinemas in India');
    expect(shortWhere({ ...base, kind: 'STREAMING_RELEASE', region: 'US' })).toBe('Streaming on an unconfirmed platform in United States');
  });
  it('leaves out "Season 1" and keeps later seasons', () => {
    expect(episodeLabel({ season: 1, episode: 10 })).toBe('Episode 10');
    expect(episodeLabel({ season: 2, episode: 3 })).toBe('Season 2 · Episode 3');
    expect(episodeLabel({ episode: 1552 })).toBe('Episode 1552');
    expect(episodeLabel({ season: 3 })).toBe('Season 3');
    expect(episodeLabel({ season: 1 })).toBe('Season 1');
    expect(episodeLabel({})).toBe('');
  });
});

describe('seasonFacts', () => {
  it('says how many episodes and when the season started or starts on Japan TV, without shifting the date', () => {
    expect(seasonFacts({ episodeCount: 12, airDate: '2024-07-02' }, '2026-12-07T23:00:00Z')).toBe('12 episodes · Japan TV from Jul 2, 2024');
    expect(seasonFacts({ episodeCount: 1, airDate: '2027-04-05' }, '2026-12-07T23:00:00Z')).toBe('1 episode · Starts on Japan TV Apr 5, 2027');
    expect(seasonFacts({ episodeCount: 8, airDate: '2022-12-08' }, '2026-12-07T23:00:00Z', 'KR')).toBe('8 episodes · From Dec 8, 2022'); // not a Japanese broadcast
    expect(seasonFacts({ episodeCount: 0 }, '2026-12-07T23:00:00Z')).toBe('');
  });
});

describe('date announced versus date changed', () => {
  const day = (localDate: string) => ({ precision: 'DAY', localDate, timezone: 'Asia/Tokyo' }) as const;
  const july = { precision: 'MONTH', year: 2027, month: 7 } as const;
  it('treats a more precise date inside the old window as an announcement', () => {
    expect(narrows({ precision: 'TBA' }, day('2027-07-03'))).toBe(true);
    expect(narrows(july, day('2027-07-03'))).toBe(true);
    expect(narrows({ precision: 'YEAR', year: 2027 }, july)).toBe(true);
    expect(narrows({ precision: 'SEASON', year: 2027, season: 'SUMMER' }, day('2027-08-30'))).toBe(true);
    // A Japan date whose broadcast time falls on the previous UTC day is still that day in Japan.
    expect(narrows(day('2027-07-03'), { precision: 'EXACT', instantUtc: '2027-07-02T15:30:00Z' })).toBe(true);
  });
  it('treats a date outside the old window, a same-precision move or a vaguer date as a real change', () => {
    expect(narrows(july, day('2027-08-01'))).toBe(false);
    expect(narrows(day('2027-07-03'), day('2027-07-10'))).toBe(false);
    expect(narrows(day('2027-07-03'), july)).toBe(false);
    expect(narrows(july, { precision: 'TBA' })).toBe(false);
  });
  it('flags "Date changed" only when some step really moved', () => {
    const base = { id: 'x', animeId: 'a', kind: 'TV_BROADCAST' as const, status: 'SCHEDULED' as const, evidenceIds: [], updatedAt: NOW };
    const step = (previous: ReleaseEvent['window']) => ({ changedAt: NOW, previous, evidenceId: 'e' });
    expect(dateMoved({ ...base, window: day('2027-07-03'), history: [step({ precision: 'TBA' }), step(july)] })).toBe(false);
    expect(dateMoved({ ...base, window: day('2027-07-10'), history: [step(july), step(day('2027-07-03'))] })).toBe(true);
    expect(dateMoved({ ...base, window: day('2027-07-03') })).toBe(false);
  });
});

describe('isUpcoming for a dated release', () => {
  const day = { precision: 'DAY', localDate: '2026-12-11', timezone: 'Asia/Tokyo' } as const;
  const ev = { id: 'x', animeId: 'a', kind: 'TV_BROADCAST' as const, window: day, status: 'SCHEDULED' as const, evidenceIds: [], updatedAt: NOW };
  it('stays upcoming through its day in its own zone and ends when that day ends there, not in UTC', () => {
    expect(isUpcoming(ev, '2026-12-11T14:59:00Z')).toBe(true); // 23:59 in Tokyo
    expect(isUpcoming(ev, '2026-12-11T15:00:00Z')).toBe(false); // midnight in Tokyo, still Dec 11 in UTC
  });
  it('uses UTC for a date with no zone', () => {
    expect(isUpcoming({ ...ev, window: { precision: 'DAY', localDate: '2026-12-11' } }, '2026-12-11T23:00:00Z')).toBe(true);
  });
});
