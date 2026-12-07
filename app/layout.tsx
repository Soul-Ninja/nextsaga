import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { catalogLabel } from '../lib/extras';
import { loadCatalogCount, loadSeed } from '../lib/data';
import { CORRECTIONS_URL, REPO_URL, SITE_URL } from '../lib/site';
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
          <div className="footer-grid">
            <div className="footer-brand">
              <Link href="/" className="brand"><Mark /><Wordmark /><span className="sr-only">Nextsaga home</span></Link>
              <p className="meta">Upcoming anime broadcasts and releases in your local time.</p>
            </div>
            <nav aria-labelledby="footer-about" className="footer-col">
              <h2 id="footer-about" className="footer-heading">About the data</h2>
              <ul>
                <li><Link href="/about#method">How dates work</Link></li>
                <li><Link href="/about#data">Data sources</Link></li>
                <li><Link href="/about#privacy">Privacy</Link></li>
              </ul>
            </nav>
            <nav aria-labelledby="footer-help" className="footer-col">
              <h2 id="footer-help" className="footer-heading">Help improve it</h2>
              <ul>
                <li><a href={CORRECTIONS_URL} rel="noopener noreferrer">Report a correction</a></li>
                <li>
                  {/* A plain link: no GitHub script or star count is loaded, so visitors make no request to GitHub until they click. */}
                  <a href={REPO_URL} rel="noopener noreferrer" className="btn github-star">
                    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" focusable="false"><path className="gh-mark" d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82a7.6 7.6 0 0 0-4 0c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z" /></svg>
                    Star on GitHub
                    <svg className="star" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
                  </a>
                </li>
              </ul>
            </nav>
          </div>
          {!seed.fictional && (
            <p className="meta footer-credit">
              {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB SVG; next/image does not optimise SVG */}
              Release data from <a href="https://www.themoviedb.org" rel="noopener noreferrer" className="tmdb-logo"><img src="/tmdb-logo.svg" alt="TMDB" width={47} height={20} /></a>. This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
            </p>
          )}
        </footer>
      </body>
    </html>
  );
}
