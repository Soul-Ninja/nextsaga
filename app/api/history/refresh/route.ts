import { BlobPreconditionFailedError } from '@vercel/blob';
import { sameEntries, updateSnapshot } from '../../../../lib/history';
import { historyEnabled, readSnapshot, writeSnapshot } from '../../../../lib/historyStore';
import { fetchTmdbSeed } from '../../../../lib/tmdb';

export const maxDuration = 60; // one TMDB refresh is ~150 paced requests

/**
 * Called by Vercel Cron four times a day (see vercel.json). Compares TMDB's current dates with the stored ones and
 * records every change, so a postponement keeps its old date. Writes to Blob only when something changed.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const token = process.env.TMDB_TOKEN;
  if (!token || !historyEnabled()) return Response.json({ skipped: 'TMDB_TOKEN or Blob store not configured' });

  // TMDB's own dates, before MAL times are added, so a broadcast-slot change is never mistaken for a postponement.
  // shortcut: TMDB responses come through the 6-hour fetch cache, so a change can be noticed up to ~6 hours late.
  const seed = await fetchTmdbSeed(token);
  const { snapshot, etag } = await readSnapshot();
  const { snapshot: next, changes } = updateSnapshot(snapshot, seed, new Date().toISOString());
  if (sameEntries(snapshot, next)) return Response.json({ releases: seed.events.length, changes: 0, written: false });

  try {
    await writeSnapshot(next, etag);
  } catch (error) {
    // Another run wrote first (Vercel may run a cron twice); its result stands and the next run catches up.
    if (error instanceof BlobPreconditionFailedError) return Response.json({ error: 'concurrent update, skipped' }, { status: 409 });
    throw error;
  }
  return Response.json({ releases: seed.events.length, changes, written: true });
}
