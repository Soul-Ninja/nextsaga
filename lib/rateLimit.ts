/**
 * Fixed-window request counter per key (e.g. visitor IP).
 * shortcut: counts live in one server instance's memory, so several instances each allow `limit`; add a Vercel
 * firewall rate-limit rule (or a shared store) for real protection once traffic is real.
 */
export function createLimiter(limit: number, windowMs: number, maxKeys = 10_000) {
  const hits = new Map<string, { start: number; count: number }>();
  const allow = function allow(key: string, now = Date.now()): boolean {
    const entry = hits.get(key);
    if (!entry || now - entry.start >= windowMs) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k); // drop expired windows
        if (hits.size >= maxKeys) hits.clear(); // memory stays bounded even under a flood of new keys
      }
      hits.set(key, { start: now, count: 1 });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
  /** Whole seconds until this key's window resets (at least 1), so a blocked visitor can be told when to retry. */
  const retryAfter = (key: string, now = Date.now()): number => {
    const entry = hits.get(key);
    return entry ? Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000)) : 1;
  };
  return Object.assign(allow, { retryAfter });
}
