/**
 * GET JSON from an external API, retrying dropped connections, timeouts, 429 and 5xx (3 attempts, honouring
 * Retry-After). Throws "<label> failed: ..." so a broken feed is loud, not silent.
 */
export async function getJson<T>(
  label: string, url: string, headers: Record<string, string>,
  fetchImpl: typeof fetch = fetch, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetchImpl(url, {
        headers: { Accept: 'application/json', ...headers },
        signal: AbortSignal.timeout(10_000),
        // Callers wrap processed results in unstable_cache or page ISR; caching raw responses here double-writes to Vercel's Data Cache.
        cache: 'no-store',
      });
    } catch (error) {
      if (error instanceof Error && 'digest' in error) throw error; // Next.js control-flow errors must not be retried
      if (attempt >= 3) throw new Error(`${label} failed: ${String(error)}`);
      await sleep(1000 * attempt);
      continue;
    }
    if (res.ok) return (await res.json()) as T;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 3) throw new Error(`${label} failed: HTTP ${res.status}`);
    const wait = Number(res.headers.get('retry-after'));
    await sleep(Number.isFinite(wait) && wait > 0 ? wait * 1000 : 1000 * attempt);
  }
}

/**
 * Shares one call among everyone who asks while it runs, and reuses its result for `ttlMs`, within this server process.
 * Next's data cache (unstable_cache) does not merge simultaneous misses, so a build rendering many pages at once
 * otherwise sent the same provider request once per page (72 AniList requests in one build, against its 30 a minute).
 * A failure is kept only for `failMs`, so a struggling provider is not asked again by every page, nor shunned for long.
 */
export function shared<T>(fn: () => Promise<T>, ttlMs: number, failMs = 5 * 60_000): () => Promise<T> {
  let entry: { promise: Promise<T>; until: number } | null = null;
  return () => {
    if (entry && Date.now() < entry.until) return entry.promise;
    const current = { promise: fn(), until: Date.now() + ttlMs };
    entry = current;
    current.promise.catch(() => { current.until = Math.min(current.until, Date.now() + failMs); });
    return current.promise;
  };
}
