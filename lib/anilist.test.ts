import { describe, expect, it, vi } from 'vitest';
import { fetchCharacters, pickCharacters } from './anilist';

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
    expect(pickCharacters(page(media({ characters: 'x' })), ['Example Warriors'], 'TV')).toEqual({ anilistId: 10, characters: [] });
  });
});

describe('fetchCharacters', () => {
  it('sends one search with the first title and throws on a rate limit instead of retrying', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify(page(media()))));
    expect((await fetchCharacters(['Example Warriors'], 'TV', ok as unknown as typeof fetch))?.anilistId).toBe(10);
    expect(JSON.parse(String((ok.mock.calls[0] as unknown as [string, RequestInit])[1].body)).variables).toEqual({ q: 'Example Warriors' });
    const limited = vi.fn(async () => new Response('{}', { status: 429 }));
    await expect(fetchCharacters(['Example Warriors'], 'TV', limited as unknown as typeof fetch)).rejects.toThrow('HTTP 429');
    expect(limited).toHaveBeenCalledTimes(1);
  });
});
