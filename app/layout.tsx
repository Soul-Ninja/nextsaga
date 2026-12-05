import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { catalogLabel } from '../lib/extras';
import { loadCatalogCount, loadSeed } from '../lib/data';
import { CORRECTIONS_URL, SITE_URL } from '../lib/site';
import { MainNav } from './MainNav';
import { SeedProvider } from './SeedProvider';
import { Mark, Wordmark } from './Wordmark';
import './globals.css';

// Self-hosted at build time (no request to Google from visitors). Barlow has no variable version, so only the
// weights the CSS uses are loaded; latin-ext covers romanised titles such as "Shōnen".
const barlow = Barlow({ weight: ['400', '600', '700'], subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-body' });
// The condensed cut is for headings and the countdown: the marquee proportions of the wordmark.
const barlowCondensed = Barlow_Condensed({ weight: ['600', '700'], subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-display' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Nextsaga',
  description: 'Upcoming anime broadcasts and releases in your local time.',
};

// The browser chrome on phones matches the black frame.
export const viewport: Viewport = { themeColor: '#000000', colorScheme: 'dark' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [seed, catalogCount] = await Promise.all([loadSeed(), loadCatalogCount()]);
  // A real count of what search covers (TMDB's Japanese animation, TV and film), rounded down; plain wording without it.
  const searchHint = catalogCount ? `Search ${catalogLabel(catalogCount)} anime` : 'Search titles';
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        <header className="site-header"><div className="site">
          <Link href="/" className="brand"><Mark /><Wordmark /><span className="sr-only">Nextsaga</span></Link>
          <MainNav />
          {/* A plain GET form, so search works before (or without) JavaScript. */}
          <form action="/search" role="search" className="site-search">
            <label htmlFor="site-q" className="sr-only">Search titles</label>
            <input id="site-q" name="q" type="search" placeholder={searchHint} autoComplete="off" />
            <button type="submit" aria-label="Search">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
            </button>
          </form>
        </div></header>
        {seed.fictional && (
          <p role="note" className="banner">
            Sample data: every title, time, platform and source on this site is fictional.
          </p>
        )}
        {seed.unavailable && <p role="status" className="banner">The upcoming schedule could not be loaded. Search is still available; reload to retry the schedule.</p>}
        <SeedProvider seed={seed}>{children}</SeedProvider>
        <footer className="site-footer">
          <ul>
            <li><Link href="/about#method">How dates work</Link></li>
            <li><Link href="/about#data">Data sources</Link></li>
            <li><Link href="/about#privacy">Privacy</Link></li>
            <li><a href={CORRECTIONS_URL} rel="noopener noreferrer">Report a correction</a></li>
          </ul>
          {!seed.fictional && (
            <p className="meta">
              {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB SVG; next/image does not optimise SVG */}
              Release data from <a href="https://www.themoviedb.org" rel="noopener noreferrer" className="tmdb-logo"><img src="/tmdb-logo.svg" alt="TMDB" width={47} height={20} /></a>. This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
            </p>
          )}
        </footer>
      </body>
    </html>
  );
}
