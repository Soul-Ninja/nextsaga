import type { Metadata } from 'next';
import Link from 'next/link';
import { CORRECTIONS_URL } from '../../lib/site';

export const metadata: Metadata = {
  title: 'Terms of use · Nextsaga',
  description: 'The plain terms for using Nextsaga: what it is, how far to trust its dates, and fair use of the site.',
};

export default function TermsPage() {
  return (
    <main className="prose-page">
      <h1>Terms of use</h1>
      <p className="meta">Last updated December 9, 2026</p>
      <p>By using Nextsaga you agree to these terms. They are short on purpose.</p>

      <h2>What Nextsaga is</h2>
      <p>A free, non-commercial website that shows when anime episodes, seasons and films are expected to come out, in your local time. It has no accounts, no ads and nothing to buy.</p>

      <h2>How far to trust a date</h2>
      <ul>
        <li>Dates come from public databases, not from studios or broadcasters, and can be wrong or change at short notice. Each date says whether it is an official announcement and when it was last checked.</li>
        <li>A broadcast date in Japan does not mean a show is available to watch where you live. Check the official site or the streaming service before you plan around a date.</li>
        <li>Nextsaga is provided as it is, without any promise that it is complete, correct or always online, and we are not responsible for decisions made from it. <Link href="/about">How dates work</Link> explains where they come from.</li>
      </ul>

      <h2>Names, pictures and data</h2>
      <ul>
        <li>Titles, posters, character pictures and trailers belong to their studios and other rights holders. Nextsaga shows them from the sources credited at the bottom of every page and claims no ownership of them.</li>
        <li>Nextsaga is not affiliated with, endorsed by or approved by TMDB, AniList, MyAnimeList, any studio or any streaming service.</li>
        <li>If you hold the rights to something shown here and want it removed, <a href={CORRECTIONS_URL} rel="noopener noreferrer">tell us</a> and we will take it down.</li>
      </ul>

      <h2>Fair use of the site</h2>
      <p>Please use Nextsaga as a person would. Do not overload it, copy its contents in bulk with automated tools, or try to get around its limits; visitors sending too many requests too quickly are paused for a moment.</p>

      <h2>Other sites</h2>
      <p>Links to YouTube, official sites and other services leave Nextsaga. Their own terms and privacy policies apply there.</p>

      <h2>Changes and contact</h2>
      <p>These terms may change as the site grows; the date at the top shows the latest version. Questions and corrections go to <a href={CORRECTIONS_URL} rel="noopener noreferrer">our GitHub page</a>. See also the <Link href="/privacy">privacy page</Link>.</p>
    </main>
  );
}
