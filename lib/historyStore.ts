import { get, put } from '@vercel/blob';
import { parseSnapshot, emptySnapshot, type HistorySnapshot } from './history';

// One private file: TMDB-derived dates must never sit at a public URL (TMDB terms forbid handing out its data).
const PATH = 'release-history.json';

/** On Vercel the store signs in through OIDC (BLOB_STORE_ID); elsewhere it needs BLOB_READ_WRITE_TOKEN. */
export const historyEnabled = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

/** The stored snapshot and its ETag (for a conditional write); an empty snapshot when none exists yet. */
export async function readSnapshot(): Promise<{ snapshot: HistorySnapshot; etag?: string }> {
  const res = await get(PATH, { access: 'private', useCache: false });
  if (!res || res.statusCode !== 200) return { snapshot: emptySnapshot() };
  let raw: unknown = null;
  try {
    raw = JSON.parse(await new Response(res.stream).text());
  } catch {
    // A damaged file is treated as empty rather than crashing the refresh.
  }
  return { snapshot: parseSnapshot(raw), etag: res.blob.etag };
}

/** Writes only if nobody else wrote since we read (ifMatch); the very first write refuses to replace a file. */
export async function writeSnapshot(snapshot: HistorySnapshot, etag?: string): Promise<void> {
  await put(PATH, JSON.stringify(snapshot), {
    access: 'private', contentType: 'application/json', addRandomSuffix: false,
    ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
  });
}
