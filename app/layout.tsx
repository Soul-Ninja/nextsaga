import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { catalogLabel } from '../lib/extras';
import { loadCatalogCount, loadSeed } from '../lib/data';
import { CORRECTIONS_URL, SITE_URL } from '../lib/site';
import { GitHubStar } from './GitHubStar';
import { MainNav } from './MainNav';
import { NavSkeleton } from './NavSkeleton';
import { PrivacyNotice } from './PrivacyNotice';
import { SeedProvider } from './SeedProvider';
import { VisitCounter } from './VisitCounter';
import { Mark, Wordmark } from './Wordmark';
import './globals.css';

// Self-hosted at build time (no request to Google from visitors). Barlow has no variable version, so only the
// weights the CSS uses are loaded; latin-ext covers romanised titles such as "Shōnen".
const barlow = Barlow({ weight: ['400', '600', '700'], subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-body' });
// The condensed cut is for headings and the countdown: the marquee proportions of the wordmark.
const barlowCondensed = Barlow_Condensed({ weight: ['600', '700'], subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-display' });

// Every page shows the schedule, so none may be kept longer than it. Without this, a page that reads data another page has just
// loaded in the same process (`shared`, lib/http.ts) has no refresh time of its own and could stay as built for days.
export const revalidate = 21600; // 6 hours; must be a plain number

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Nextsaga',
  description: 'Upcoming anime broadcasts and releases in your local time.',
  // How shared links look on social sites and chat apps; pages add their own title.
  openGraph: { siteName: 'Nextsaga', type: 'website', locale: 'en_US' },
  twitter: { card: 'summary' },
};

// The browser chrome on phones matches the black frame.
export const viewport: Viewport = { themeColor: '#000000', colorScheme: 'dark' };

// Every link goes to a real page or filter on the site; nothing here promises a page that does not exist.
const FOOTER_LINKS: Array<[heading: string, links: Array<[label: string, href: string]>]> = [
  ['Release dates', [['This week on the Radar', '/radar'], ['All upcoming anime', '/horizon'], ['Upcoming movies', '/horizon?format=MOVIE'], ['TV series and seasons', '/horizon?format=TV'], ['Trending this week', '/#trending'], ['News', '/news']]],
  ['Genres', [['Action', '/horizon?genre=Action'], ['Fantasy', '/horizon?genre=Fantasy'], ['Isekai', '/horizon?genre=Isekai'], ['Romance', '/horizon?genre=Romance'], ['Comedy', '/horizon?genre=Comedy'], ['Sci-Fi', '/horizon?genre=Sci-Fi']]],
  ['Your universe', [['My Universe', '/my-universe'], ['Search all anime', '/search'], ['Report a correction', CORRECTIONS_URL]]],
  ['Nextsaga', [['About', '/about'], ['How dates work', '/about#method'], ['Data sources', '/about#data'], ['Privacy', '/privacy'], ['Terms of use', '/terms']]],
];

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
          <GitHubStar className="header-star" label="Star" />
        </div></header>
        {seed.fictional && (
          <p role="note" className="banner">
            Sample data: every title, time, platform and source on this site is fictional.
          </p>
        )}
        {seed.unavailable && <p role="status" className="banner">The upcoming schedule could not be loaded. Search is still available; reload to retry the schedule.</p>}
        <NavSkeleton />
        <SeedProvider seed={seed}>{children}</SeedProvider>
        <footer className="site-footer">
          <div className="footer-grid">
            <div className="footer-brand">
              <Link href="/" className="brand"><Mark /><Wordmark /><span className="sr-only">Nextsaga home</span></Link>
              <p className="footer-tagline">Upcoming anime broadcasts, new seasons and films, counted down in your own time zone. Refreshed every 6 hours.</p>
              <GitHubStar className="btn github-star" label="Star on GitHub" />
            </div>
            {FOOTER_LINKS.map(([heading, links]) => (
              <nav key={heading} aria-label={heading} className="footer-col">
                <h2 className="footer-heading">{heading}</h2>
                <ul>
                  {links.map(([label, href]) => (
                    <li key={href}>{href.startsWith('http') ? <a href={href} rel="noopener noreferrer">{label}</a> : <Link href={href}>{label}</Link>}</li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="footer-bottom">
            <p className="footer-copy">© {new Date().getFullYear()} Nextsaga · Free, no ads, no accounts</p>
            {!seed.fictional && (
              <p className="footer-sources">
                <a href="https://www.themoviedb.org" rel="noopener noreferrer" className="footer-tmdb">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB SVG; next/image does not optimise SVG */}
                  <img src="/tmdb-logo.svg" alt="TMDB" width={47} height={20} className="tmdb-logo-img" />
                </a>
                <span>Data and images from <a href="https://www.themoviedb.org" rel="noopener noreferrer">TMDB</a>, <a href="https://anilist.co" rel="noopener noreferrer">AniList</a> and <a href="https://myanimelist.net" rel="noopener noreferrer">MyAnimeList</a>; streaming data from <a href="https://www.justwatch.com" rel="noopener noreferrer">JustWatch</a>; news from <a href="https://www.animenewsnetwork.com" rel="noopener noreferrer">Anime News Network</a>. Artwork © its rights holders.</span>
              </p>
            )}
          </div>
          {!seed.fictional && (
            <p className="footer-legal">This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. Nextsaga is not affiliated with AniList or MyAnimeList.</p>
          )}
        </footer>
        <PrivacyNotice />
        <VisitCounter />
      </body>
    </html>
  );
}
