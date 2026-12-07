import { describe, expect, it } from 'vitest';
import { animeTags, tagsOf } from './genres';

describe('animeTags', () => {
  it('maps TMDB keywords to fan genres, case-insensitively, in display order', () => {
    expect(animeTags(['Comedy'], ['Isekai', 'high school', 'romcom'])).toEqual(['Comedy', 'Romance', 'School', 'Isekai']);
  });
  it('splits TMDB paired genres sensibly', () => {
    expect(animeTags(['Action & Adventure'], [])).toEqual(['Action', 'Adventure']);
    expect(animeTags(['War & Politics'], [])).toEqual(['War', 'Politics']);
    expect(animeTags(['Sci-Fi & Fantasy'], ['magic'])).toEqual(['Fantasy']); // keywords decide
    expect(animeTags(['Sci-Fi & Fantasy'], ['giant robot'])).toEqual(['Sci-Fi', 'Mecha']);
    expect(animeTags(['Sci-Fi & Fantasy'], [])).toEqual(['Fantasy', 'Sci-Fi']); // no keywords: TMDB's pair stands
  });
  it('maps film genres and ignores ones with no fan equivalent', () => {
    expect(animeTags(['Animation', 'Science Fiction', 'History', 'TV Movie'], [])).toEqual(['Sci-Fi', 'Historical']);
  });
  it('gives no tag from a keyword it does not know, and never an adult tag', () => {
    expect(animeTags([], ['ocean', 'remake', 'hentai', 'anime'])).toEqual([]);
  });
  it('accepts names that are already canonical', () => {
    expect(animeTags(['Sci-Fi', 'Drama'], [])).toEqual(['Drama', 'Sci-Fi']);
  });
});

describe('tagsOf', () => {
  it('prefers stored tags and falls back to genres', () => {
    expect(tagsOf({ tags: ['Isekai'], genres: ['Drama'] })).toEqual(['Isekai']);
    expect(tagsOf({ genres: ['Fantasy'] })).toEqual(['Fantasy']);
    expect(tagsOf({})).toEqual([]);
  });
});
