import { afterEach, expect, it, vi } from 'vitest';

vi.mock('./AnimeDetail', () => ({ AnimeDetail: () => null }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('builds no title page ahead of time, so nobody is served one without its AniList characters and seasons', async () => {
  const { generateStaticParams } = await import('./page');
  expect(await generateStaticParams()).toEqual([]);
});

// A thrown error is never cached: Next keeps the last good page, or shows app/error.tsx and tries again next time.
it('fails loudly when TMDB is down, so an error message is never saved as the page', async () => {
  vi.stubEnv('TMDB_TOKEN', 'test');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
  const { default: AnimePage } = await import('./page');
  await expect(AnimePage({ params: Promise.resolve({ slug: 'tmdb-tv-1' }) })).rejects.toThrow('TMDB');
  const { default: SeasonPage } = await import('./season/[number]/page');
  await expect(SeasonPage({ params: Promise.resolve({ slug: 'tmdb-tv-1', number: '1' }) })).rejects.toThrow('TMDB');
});
