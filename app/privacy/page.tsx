import type { Metadata } from 'next';
import Link from 'next/link';
import { CORRECTIONS_URL } from '../../lib/site';

export const metadata: Metadata = {
  title: 'Privacy · Nextsaga',
  description: 'Nextsaga has no accounts, cookies or ads, and counts page views anonymously. What stays in your browser, and what other sites see.',
};

// Every statement here must stay true of the code: update it in the same change as anything it describes.
export default function PrivacyPage() {
  return (
    <main className="prose-page">
      <h1>Privacy</h1>
      <p className="meta">Last updated December 12, 2026</p>
      <p>There are no accounts, cookies or ads. We count page views with Vercel Web Analytics, which does not tell us who you are (see Visit counts below). Nothing else from a third party runs on a page except YouTube’s trailer player, and only after you press play (see Trailers below).</p>

      <h2>What stays in your browser</h2>
      <p>A few things are saved in this browser’s local storage so the site remembers them. They never leave your device and are never sent to us:</p>
      <ul>
        <li>the titles you follow, with their names, poster file names and genres, so My Universe and your suggestions work;</li>
        <li>the titles you add to your lists (continue watching, plan to watch, completed, dropped), with their names, poster file names and genres;</li>
        <li>the title you pinned to the top of the home page, if any;</li>
        <li>that you closed the privacy notice.</li>
      </ul>
      <p>Clearing this site’s data in your browser settings removes all of them. Nothing else is stored. My Universe can save your follows and lists to a backup file, and your followed releases to a calendar file, on your own device; both files are made in your browser and never sent to us.</p>

      <h2>What other services see</h2>
      <ul>
        <li><strong>Hosting.</strong> Nextsaga runs on <a href="https://vercel.com/legal/privacy-policy" rel="noopener noreferrer">Vercel</a>, which receives each request, including your IP address, to deliver pages and to limit visitors who send too many requests too quickly. We do not use this to identify or follow anyone.</li>
        <li><strong>Visit counts.</strong> <a href="https://vercel.com/docs/analytics/privacy-policy" rel="noopener noreferrer">Vercel Web Analytics</a> counts page views without cookies: the page address (without what you searched for), the site you came from, and your country, device type and browser. We see totals, not who you are.</li>
        <li><strong>Pictures.</strong> Posters, banners, photos and episode images load straight from TMDB’s and AniList’s image servers, so those servers see a request from your browser, as with any picture on the web. Your browser does not tell them which Nextsaga page you are on.</li>
        <li><strong>Trailers.</strong> Trailers play on title pages in YouTube’s player, using YouTube’s privacy-enhanced mode (youtube-nocookie.com). Before you press play, nothing from YouTube loads: the frame shows TMDB’s art. When you press play, your browser connects to YouTube, which may then store data in your browser, and YouTube’s privacy policy applies to that video. If a video is blocked in your country, the player tries the next trailer. If you would rather not connect to YouTube, don’t press play.</li>
        <li><strong>Where to watch.</strong> Streaming services, their logos and links come from TMDB, with data from JustWatch, and are loaded with the page. The list is for India for everyone; we do not look up where you are. A service link opens TMDB’s page for the title, from which you choose where to go.</li>
        <li><strong>Google Calendar.</strong> “Add to Google Calendar” is a link that opens Google’s own page with that one release filled in. Google sees it only if you click.</li>
        <li><strong>News.</strong> Headlines are fetched by our server and come with the page. The news site sees you only if you open a story, and which titles you follow is never sent to anyone.</li>
        <li><strong>Official sites.</strong> These are plain links. The studio’s site is contacted only if you choose to open one, and its own privacy policy then applies.</li>
        <li><strong>Search.</strong> What you search for is part of the page address. We do not store it.</li>
        <li><strong>Corrections.</strong> Reports go to <a href={CORRECTIONS_URL} rel="noopener noreferrer">GitHub</a>, where they are public and GitHub’s privacy policy applies.</li>
      </ul>

      <h2>Changes</h2>
      <p>If any of this changes, this page will say so first, with a new date at the top. See also the <Link href="/terms">terms of use</Link>.</p>
    </main>
  );
}
