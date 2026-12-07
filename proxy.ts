import { checkRateLimit } from '@vercel/firewall';
import { NextResponse, type NextRequest } from 'next/server';
import { overLimit } from './lib/firewallLimit';

/**
 * Rate limiting for the pages that cost the most to serve (search and title pages). The Vercel Firewall counts the
 * requests (see lib/firewallLimit.ts); over the limit, the visitor gets Nextsaga's "Too many requests" page with a
 * 429 status instead of Vercel's plain one. The address bar keeps the page they asked for, so "Try again" retries it.
 */
export async function proxy(request: NextRequest) {
  if (process.env.VERCEL !== '1') return NextResponse.next(); // the firewall only exists on Vercel
  if (await overLimit(request, checkRateLimit)) {
    return NextResponse.rewrite(new URL('/rate-limited', request.url), { status: 429 });
  }
  return NextResponse.next();
}

// Link prefetches (the router sends them with a `next-router-prefetch` header) are left out: a page full of title
// links prefetches them all, and that is not a person browsing. Next reads this config statically, so it stays literal.
export const config = {
  matcher: [
    { source: '/search', missing: [{ type: 'header', key: 'next-router-prefetch' }] },
    { source: '/anime/:path*', missing: [{ type: 'header', key: 'next-router-prefetch' }] },
  ],
};
