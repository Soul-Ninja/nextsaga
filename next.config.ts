import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // With empty caches the first page waits for the whole schedule (hundreds of TMDB calls), close to the default 60 seconds.
  staticPageGenerationTimeout: 180,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }, ...['/horizon', '/news'].map((source) => ({
      // Rendered per request for their filters, so without this every visit rebuilt a page of up to 900 KB. Vercel's CDN keeps
      // each address for an hour (the data underneath refreshes every 6 hours, news hourly); browsers are not told to cache.
      source,
      headers: [{ key: 'Vercel-CDN-Cache-Control', value: 'max-age=3600, stale-while-revalidate=21600' }],
    }))];
  },
};

export default nextConfig;
