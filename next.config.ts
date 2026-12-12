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
    }];
  },
};

export default nextConfig;
