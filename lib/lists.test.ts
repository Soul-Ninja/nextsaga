import { describe, expect, it } from 'vitest';
import { mergeBackup, onShelf, parseBackup, parseLists, setShelf, toBackup, withSavedTitles } from './lists';

const NOW = '2026-12-11T10:00:00Z';
const a = { id: 'tmdb-tv-1', slug: 'tmdb-tv-1', posterPath: '/abc.jpg' };

describe('saved lists', () => {
  it('puts a title on a shelf, moves it, and takes it off', () => {
    const planned = setShelf({}, a, 'Example', 'plan', NOW);
    expect(planned).toEqual({ 'tmdb-tv-1': { shelf: 'plan', title: 'Example', slug: 'tmdb-tv-1', posterPath: '/abc.jpg', savedAt: NOW } });
    expect(setShelf(planned, a, 'Example', 'watched', NOW)['tmdb-tv-1']!.shelf).toBe('watched'); // one shelf per title
    expect(setShelf(planned, a, 'Example', null, NOW)).toEqual({});
    expect(parseLists(JSON.stringify(setShelf({}, a, 'Example', 'watching', NOW)))['tmdb-tv-1']!.shelf).toBe('watching'); // Continue watching
  });

  it('reads stored lists defensively: corrupt or odd entries are dropped, the rest kept', () => {
    expect(parseLists('{bad')).toEqual({});
    expect(parseLists('[]')).toEqual({});
    const raw = JSON.stringify({
      'tmdb-tv-1': { shelf: 'watched', title: 'Kept', slug: 'tmdb-tv-1', posterPath: 'https://evil.example/x.jpg', savedAt: NOW },
      'tmdb-tv-2': { shelf: 'favourite', title: 'Bad shelf', slug: 'tmdb-tv-2' },
      'BAD ID': { shelf: 'plan', title: 'Bad id', slug: 'x' },
      'tmdb-tv-3': { shelf: 'plan', title: ' ', slug: 'tmdb-tv-3' },
    });
    expect(parseLists(raw)).toEqual({ 'tmdb-tv-1': { shelf: 'watched', title: 'Kept', slug: 'tmdb-tv-1', savedAt: NOW } }); // unsafe poster dropped
  });

  it('lists a shelf newest first and can show titles the schedule no longer carries', () => {
    const lists = { ...setShelf({}, a, 'Old', 'plan', '2026-01-01T00:00:00Z'), ...setShelf({}, { id: 'tmdb-tv-2', slug: 'tmdb-tv-2' }, 'New', 'plan', NOW) };
    expect(onShelf(lists, 'plan')).toEqual(['tmdb-tv-2', 'tmdb-tv-1']);
    expect(onShelf(lists, 'dropped')).toEqual([]);
    const seed = withSavedTitles({ fictional: false, anime: [], events: [], evidence: [] }, lists);
    expect(seed.anime).toContainEqual({ id: 'tmdb-tv-1', slug: 'tmdb-tv-1', titles: { en: 'Old' }, posterPath: '/abc.jpg' });
  });

  it('backs up and restores without ever losing what is already here', () => {
    const here = { follows: ['tmdb-tv-1'], followTitles: {}, lists: setShelf({}, a, 'Example', 'watched', NOW) };
    const file = toBackup({ follows: ['tmdb-tv-2'], followTitles: {}, lists: setShelf({}, a, 'Example', 'dropped', NOW) });
    const restored = parseBackup(file)!;
    const merged = mergeBackup(here, restored);
    expect(merged.follows).toEqual(['tmdb-tv-1', 'tmdb-tv-2']);
    expect(merged.lists['tmdb-tv-1']!.shelf).toBe('watched'); // the shelf chosen here wins
    expect(parseBackup('not json')).toBeNull();
    expect(parseBackup(JSON.stringify({ follows: ['x'] }))).toBeNull(); // not a Nextsaga file
  });
});
