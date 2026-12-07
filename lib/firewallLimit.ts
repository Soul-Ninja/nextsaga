/**
 * The page rate limit, counted by the Vercel Firewall (a dashboard rule whose condition is `@vercel/firewall` with
 * this ID) and enforced in proxy.ts, so a visitor over the limit sees Nextsaga's own "Too many requests" page.
 */
export const RATE_LIMIT_ID = 'pages';

// The check is one round trip to the firewall; if it is slow, the visitor is let through rather than kept waiting.
const TIMEOUT_MS = 400;

export type FirewallCheck = (id: string, options: { request: Request; timeout: number }) => Promise<{ rateLimited: boolean; error?: string }>;

/**
 * True only when the firewall says this request is over the limit. A timeout, a network error or a missing rule
 * lets the request through (fails open): an outage of the check must never lock real visitors out.
 */
export async function overLimit(request: Request, check: FirewallCheck): Promise<boolean> {
  try {
    const { rateLimited } = await check(RATE_LIMIT_ID, { request, timeout: TIMEOUT_MS });
    return rateLimited === true;
  } catch {
    return false;
  }
}
