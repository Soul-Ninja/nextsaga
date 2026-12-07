import type { Metadata } from 'next';
import { RateLimited } from '../RateLimited';

export const metadata: Metadata = { title: 'Too many requests · Nextsaga', robots: { index: false } };

/**
 * "Too many requests", shown by proxy.ts in place of a page when the Vercel Firewall says the visitor is over the limit
 * (with a 429 status). The firewall does not say when the limit resets, so there is no countdown.
 */
export default function RateLimitedPage() {
  return <RateLimited retryLabel="Try again" />;
}
