import { BlobPreconditionFailedError } from '@vercel/blob';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptySnapshot, updateSnapshot } from '../../../../lib/history';
import { readSnapshot, writeSnapshot } from '../../../../lib/historyStore';
import { fetchTmdbSeed } from '../../../../lib/tmdb';
import type { Seed } from '../../../../lib/types';
import { GET } from './route';

vi.mock('../../../../lib/tmdb', () => ({ fetchTmdbSeed: vi.fn() }));
vi.mock('../../../../lib/historyStore', () => ({ historyEnabled: () => true, readSnapshot: vi.fn(), writeSnapshot: vi.fn() }));

const NOW = '2026-11-20T00:00:00Z';
const seed = (localDate: string): Seed => ({
  fictional: false,
  anime: [{ id: 'tmdb-tv-1', slug: 'show-1', titles: { en: 'Show' } }],
  events: [{ id: 'tmdb-tv-1-s1e8', animeId: 'tmdb-tv-1', kind: 'TV_BROADCAST', status: 'SCHEDULED',
    window: { precision: 'DAY', localDate, timezone: 'Asia/Tokyo' }, evidenceIds: ['ev-tmdb-tv-1'], updatedAt: NOW }],
  evidence: [{ id: 'ev-tmdb-tv-1', sourceName: 'TMDB', url: 'https://www.themoviedb.org/tv/1', claim: 'x', observedAt: NOW, confidence: 'SECONDARY', rightsStatus: 'APPROVED' }],
});
const call = (auth?: string) => GET(new Request('http://localhost/api/history/refresh', { headers: auth ? { authorization: auth } : {} }));

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe('GET /api/history/refresh', () => {
  it('refuses requests without the cron secret, and when no secret is configured', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret-value-1234');
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong')).status).toBe(401);
    vi.stubEnv('CRON_SECRET', '');
    expect((await call('Bearer ')).status).toBe(401);
    expect(fetchTmdbSeed).not.toHaveBeenCalled();
  });

  it('records a postponement with a conditional write', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret-value-1234');
    vi.stubEnv('TMDB_TOKEN', 't');
    vi.mocked(fetchTmdbSeed).mockResolvedValue(seed('2026-12-04'));
    vi.mocked(readSnapshot).mockResolvedValue({ snapshot: updateSnapshot(emptySnapshot(), seed('2026-11-27'), NOW).snapshot, etag: '"e1"' });
    const res = await call('Bearer s3cret-value-1234');
    expect(await res.json()).toMatchObject({ changes: 1, written: true });
    const [written, etag] = vi.mocked(writeSnapshot).mock.calls[0]!;
    expect(etag).toBe('"e1"');
    expect(written.events['tmdb-tv-1-s1e8']!.history[0]!.previous).toMatchObject({ localDate: '2026-11-27' });
  });

  it('does not write when nothing changed', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret-value-1234');
    vi.stubEnv('TMDB_TOKEN', 't');
    vi.mocked(fetchTmdbSeed).mockResolvedValue(seed('2026-11-27'));
    vi.mocked(readSnapshot).mockResolvedValue({ snapshot: updateSnapshot(emptySnapshot(), seed('2026-11-27'), NOW).snapshot, etag: '"e1"' });
    expect(await (await call('Bearer s3cret-value-1234')).json()).toMatchObject({ written: false });
    expect(writeSnapshot).not.toHaveBeenCalled();
  });

  it('backs off with 409 when another run wrote first', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret-value-1234');
    vi.stubEnv('TMDB_TOKEN', 't');
    vi.mocked(fetchTmdbSeed).mockResolvedValue(seed('2026-12-04'));
    vi.mocked(readSnapshot).mockResolvedValue({ snapshot: emptySnapshot() });
    vi.mocked(writeSnapshot).mockRejectedValue(new BlobPreconditionFailedError());
    expect((await call('Bearer s3cret-value-1234')).status).toBe(409);
  });
});
