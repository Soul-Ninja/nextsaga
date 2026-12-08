import { describe, expect, it, vi } from 'vitest';
import { fetchWikidataLinks, parseWikidata } from './wikidata';

// Hand-written rows shaped like Wikidata SPARQL JSON results.
const row = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const results = (...rows: object[]) => ({ results: { bindings: rows } });

describe('parseWikidata', () => {
  it('links a TMDB title to its one AniList ID and a plain official site', () => {
    expect(parseWikidata(results(
      row({ tv: '312522', anilist: '206951', site: 'https://example.jp/' }),
      row({ movie: '777', site: 'https://film.example.jp/' }),
    ))).toEqual({
      'tmdb-tv-312522': { anilistId: 206951, officialSite: 'https://example.jp/' },
      'tmdb-movie-777': { officialSite: 'https://film.example.jp/' },
    });
  });
  it('drops an AniList ID when Wikidata gives several, and unsafe or malformed values', () => {
    expect(parseWikidata(results(
      row({ tv: '1', anilist: '10' }), row({ tv: '1', anilist: '11' }),
      row({ tv: '2', site: 'javascript:alert(1)' }), row({ tv: 'x', anilist: '5' }), row({ tv: '3', anilist: '-4' }),
    ))).toEqual({});
    expect(parseWikidata('nonsense')).toEqual({});
  });
});

describe('fetchWikidataLinks', () => {
  it('sends a descriptive User-Agent and throws on failure', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify(results(row({ tv: '1', anilist: '10' })))));
    expect(await fetchWikidataLinks(ok as unknown as typeof fetch)).toEqual({ 'tmdb-tv-1': { anilistId: 10 } });
    expect(((ok.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>)['User-Agent']).toMatch(/^Nextsaga\/1\.0 \(https:\/\/github\.com\//);
    const down = vi.fn(async () => new Response('', { status: 503 }));
    await expect(fetchWikidataLinks(down as unknown as typeof fetch)).rejects.toThrow('HTTP 503');
  });
});
