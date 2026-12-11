import { describe, expect, it } from 'vitest';
import { titleFaq, type FaqInput } from './faq';
import type { Anime, ReleaseEvent } from './types';

const anime: Anime = { id: 'a', slug: 'a', titles: { en: 'Example' }, format: 'TV', studios: ['Studio A', 'Studio B'] };
const ev = (window: ReleaseEvent['window'], extra: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: 'e', animeId: 'a', kind: 'TV_BROADCAST', region: 'JP', window, status: 'SCHEDULED', evidenceIds: [], updatedAt: '2026-12-12T00:00:00Z', ...extra });
const faq = (over: Partial<FaqInput> = {}) => titleFaq({ anime, title: 'Example', seasons: [], directors: [], zone: 'UTC', ...over });
const answer = (items: ReturnType<typeof faq>, start: string) => items.find((i) => i.q.startsWith(start))?.a;

describe('titleFaq', () => {
  it('gives an announced month as a month, never a day', () => {
    const items = faq({ next: ev({ precision: 'MONTH', year: 2027, month: 7 }, { season: 2, episode: 1 }) });
    expect(answer(items, 'When does')).toBe('Season 2 is announced for July 2027, as a TV broadcast in Japan. Only the month has been announced so far, not the exact day.');
    expect(answer(items, 'Will there be')).toBe('Yes. Season 2 has been announced for July 2027.');
  });
  it('asks about the next episode for a weekly show and keeps the platform name as written', () => {
    const items = faq({ next: ev({ precision: 'DAY', localDate: '2026-12-13', timezone: 'Asia/Tokyo' }, { episode: 5, platform: 'TV Tokyo' }) });
    expect(items[0]).toEqual({ q: 'When does the next episode of Example air?', a: 'Episode 5 is listed for Sun, Dec 13, 2026, as a TV broadcast in Japan on TV Tokyo.' });
    expect(answer(items, 'Will there be')).toBe('No new season has been announced yet. Follow Example and any announcement shows up in My Universe.');
  });
  it('names streaming services only as JustWatch lists them for the visitor’s country, and says a Japan broadcast is not worldwide', () => {
    expect(answer(faq({ watch: { country: 'India', services: ['Crunchyroll', 'Netflix'] } }), 'Where can I watch'))
      .toBe('In India, JustWatch lists Example for streaming on Crunchyroll and Netflix. A broadcast in Japan doesn’t mean it can be watched everywhere.');
    expect(answer(faq({ watch: { country: 'India', services: [] } }), 'Where can I watch')).toMatch(/^JustWatch lists no streaming service for Example in India yet\./);
    expect(answer(faq(), 'Where can I watch')).toMatch(/^Choose your country.*doesn’t mean it can be watched everywhere\.$/);
  });
  it('says nothing is listed rather than guessing, and mentions an earlier date when the date moved', () => {
    expect(answer(faq(), 'When does')).toMatch(/^No upcoming release is listed/);
    const moved = ev({ precision: 'DAY', localDate: '2027-02-01', timezone: 'Asia/Tokyo' }, { history: [{ changedAt: '2026-12-01T00:00:00Z', previous: { precision: 'DAY', localDate: '2027-01-08', timezone: 'Asia/Tokyo' }, evidenceId: 'x' }] });
    expect(answer(faq({ next: moved }), 'When does')).toMatch(/previously Fri, Jan 8, 2027\.$/);
    expect(answer(faq({ next: ev({ precision: 'TBA' }, { season: 3 }) }), 'Will there be')).toBe('Yes. Season 3 has been announced, without a date yet.');
  });
  it('counts episodes only where known, and names studios and directors', () => {
    const items = faq({ seasons: [{ name: 'Season 1', episodes: 12 }, { name: 'Season 2', episodes: 13 }, { name: 'Movie' }], directors: ['Jane Doe'] });
    expect(answer(items, 'How many')).toBe('25 episodes across 2 seasons and parts: Season 1 (12) and Season 2 (13).');
    expect(answer(items, 'Who makes')).toBe('Example is made by Studio A and Studio B. Directed by Jane Doe.');
    expect(answer(faq({ anime: { ...anime, studios: [] } }), 'Who makes')).toBeUndefined();
    expect(answer(faq(), 'How many')).toBeUndefined();
  });
  it('asks no new-season question for a film', () => {
    expect(answer(faq({ anime: { ...anime, format: 'MOVIE' } }), 'Will there be')).toBeUndefined();
  });
});
