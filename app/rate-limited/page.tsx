import type { Metadata } from 'next';
import { RateLimited } from '../RateLimited';

export const metadata: Metadata = { title: 'Too many requests · Nextsaga', robots: { index: false } };

/**
 * A stand-alone "too many requests" page, for a rule outside the app (such as a firewall rule) that can send
 * visitors here. It does not know when the limit resets, so it shows no countdown.
 */
export default function RateLimitedPage() {
  return <RateLimited retryHref="/" retryLabel="Try again" />;
}
