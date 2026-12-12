/**
 * Keeps only videos YouTube still serves to embedders, asked through its public oEmbed endpoint (no key, no visitor
 * data). A private, deleted or embedding-disabled video answers 4xx and is dropped. A timeout, 429 or 5xx says nothing
 * about the video, so it stays. oEmbed does not report country blocks: the player handles those (app/TrailerPlayer.tsx).
 */
export async function playable<T>(items: T[], keyOf: (item: T) => string, fetchImpl: typeof fetch = fetch): Promise<T[]> {
  const ok = await Promise.all(items.map(async (item) => {
    const video = encodeURIComponent(`https://www.youtube.com/watch?v=${keyOf(item)}`);
    try {
      const { status } = await fetchImpl(`https://www.youtube.com/oembed?format=json&url=${video}`, { signal: AbortSignal.timeout(5000) });
      return status < 400 || status === 429 || status >= 500;
    } catch {
      return true;
    }
  }));
  return items.filter((_, i) => ok[i]);
}
