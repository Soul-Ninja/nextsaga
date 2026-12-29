import type { Metadata } from 'next';
import Link from 'next/link';
import { CORRECTIONS_URL } from '../../lib/site';
import { loadSeed } from '../../lib/data';

export const metadata: Metadata = { title: 'About · Nextsaga' };

export default async function AboutPage() {
  const seed = await loadSeed();
  return (
    <main className="prose">
      <h1>About Nextsaga</h1>
      <p>Nextsaga shows when the anime you are waiting for comes out, in your own timezone, and only says what a source supports.</p>

      <h2 id="method">How dates work</h2>
      <ul>
        <li>Exact times are stored in UTC and shown in your timezone, so the Radar groups releases by <em>your</em> calendar day.</li>
        <li>Dates are only as precise as the source: “Fall 2027”, “2027” or “Release date TBA” never become a made-up day. When only a month, season or year is announced, the countdown runs to the first moment of that window (the start of July, or April for a spring season, in Japan time for a Japanese release), marked approximate, because the release can fall anywhere in it. “Release date TBA” gets no countdown at all.</li>
        <li>The home-page countdown runs to an announced time when there is one. When only the date is known, it shows how many days are left until that date in the release’s own country (“In 4 days · Japan date · time TBA”), without a clock, because the time has not been announced. On the day itself it says what happens, such as “Airs today” for a TV broadcast, never “out now”: airing in Japan does not mean it can be watched everywhere.</li>
        <li>A Japanese TV broadcast, a streaming release in one country and a cinema opening are separate events. A broadcast airing does not mean the episode can be streamed where you are.</li>
        <li>When a date changes, the old date is kept and shown with the source that changed it.</li>
      </ul>

      <h2 id="data">Where the data comes from</h2>
      {seed.fictional ? (
        <p>Everything on this site is currently <strong>fictional sample data</strong> used to build and test it. No real titles, dates, platforms or sources are shown yet.</p>
      ) : (
        <>
          <p>Release dates come from <a href="https://www.themoviedb.org" rel="noopener noreferrer">TMDB</a> (The Movie Database), a community-built film and TV database, and are refreshed every few hours. TMDB lists TV episodes by the date they air in Japan, without a time, so those show only the date.</p>
          <p>News comes from <a href="https://www.animenewsnetwork.com" rel="noopener noreferrer">Anime News Network</a>’s public feed, checked hourly for the News page and every six hours elsewhere (the headline only; each story opens the article on their site), from changes in our own release data, and from stories we add by hand. Every story is labelled: “Confirmed” links the official source, “Reported” comes from a publication or a release database, and rumours and predictions are kept apart and say who claims them.</p>
          <p>“For you”, “Picked for you” and the news about your titles are worked out in your browser from what you follow and list there. A pick shares at least two genres or tags with the title it names.</p>
          <p>“Where to watch in India” on title pages lists the streaming, rental and purchase services <a href="https://www.justwatch.com" rel="noopener noreferrer">JustWatch</a> knows of in India, through TMDB. It is extra information only: an anime is never left out because no service lists it, and when nothing is listed the box is simply not shown.</p>
          <p>“If you like” suggestions say why each one is there. Anime with similar stories come first: they share at least two TMDB story themes, and a rare shared theme counts for more than a common one. If there are not enough, anime from the same original creator follow, then the same animation studio, then broader matches on theme or genre. An anime with no checked connection is never added to fill the row. Trivia comes from TMDB’s credits and from facts we checked by hand, each linked to its source.</p>
          <p>Where TMDB gives only a date, the expected time comes from the show’s weekly broadcast slot on <a href="https://myanimelist.net" rel="noopener noreferrer">MyAnimeList</a> and is marked “expected”: breaks, specials and delays can change it.</p>
          <p>Upcoming seasons that TMDB has no date for yet (such as a “Season 2” announced only for next year) and new series it has no date for take their announced year, season or date from MyAnimeList’s and AniList’s lists of upcoming anime, exactly as precise as it is listed there. TMDB sometimes counts a new season as more episodes of the last one; when either list starts a season on the day of TMDB’s next episode, it is shown as that season’s premiere. Undated films on those lists are included too, with TMDB’s own status.</p>
          <p>A title’s characters, their pictures and which are main characters come from <a href="https://anilist.co" rel="noopener noreferrer">AniList</a>, shown only when exactly one AniList entry has the same title. So does the list of seasons, because TMDB sometimes files several seasons as one: each season’s episodes are TMDB’s, placed in that season by the date they aired in Japan. Where <a href="https://www.wikidata.org" rel="noopener noreferrer">Wikidata</a> records which AniList entry a title is, that link is used instead of matching titles.</p>
          <p>Title pages also show TMDB’s banner art, voice cast, key staff, keywords and recommended anime. Trailers from TMDB’s and AniList’s video lists play in YouTube’s player on the title page, and only once you press play; until then nothing from YouTube loads.</p>
          <p>Each title’s page lists the source of every release date and when it was last checked. A database listing is not an official announcement, and the title page says so.</p>
          <p className="meta">This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p>
        </>
      )}

      <h2 id="ratings">How the rating is worked out</h2>
      <p>A title’s rating combines its users’ scores on TMDB (out of 10) and AniList (out of 100, read as out of 10), weighted by how many ratings each site has, so the site with more ratings counts for more. The number under it is the total of both. No rating is shown with fewer than 20 ratings in all. It reflects what fans on those sites think, not Nextsaga’s opinion.</p>

      <h2 id="ranking">How titles are picked and ranked</h2>
      <ul>
        <li>“Most anticipated” lists upcoming series, season and film premieres (not weekly episodes), ordered by how many fans have already put them on their MyAnimeList and AniList lists. MyAnimeList has more users, so AniList’s numbers are first scaled to its size (by the typical difference between the two for the same title) and then averaged with it; a title on only one of them is ranked by that one. Titles on neither come after, by TMDB’s popularity score, then by the soonest date. These numbers only set the order: they are not shown, and they are not a count of everyone waiting. The rows under it are ordered the same way.</li>
        <li>“From manhwa” lists upcoming anime adapted from Korean comics (manhwa and webtoons). A title is in it only when AniList links it to a Korean comic as its source or TMDB tags it “based on manhwa”, so an adaptation neither site has marked yet is missing. Korean and Chinese productions are included on this site only with TMDB’s “based on manhwa” tag, and show their own country and dates. The row is hidden when there are none.</li>
        <li>“Top 10 anime”, This week: TMDB’s weekly trending list, keeping only anime, in TMDB’s order. A title page’s “#3 in trending anime this week” is its place in that list. It measures attention on TMDB, not how many people are watching.</li>
        <li>“Top 10 anime”, All time: the anime series with the most ratings on TMDB. Films are left out: they reach a much wider audience on TMDB than series and would fill the list. The number of ratings decides the order but is not shown. Both lists include anything fans care about, airing or finished, unlike “Most anticipated”, which is only upcoming premieres.</li>
        <li>Genres such as Isekai, Mecha or Slice of Life come from TMDB’s genres and keywords for each title. A title gets a genre only when TMDB lists a matching genre or keyword, and a genre is offered only when at least one upcoming title has it.</li>
        <li>“More like this” is TMDB’s list of recommended titles, keeping only anime.</li>
        <li>The number in the search box is how many Japanese-language animated series and films TMDB lists, rounded down. Search looks through those, plus the Korean and Chinese manhwa adaptations described above.</li>
        <li>The top of the home page shows five titles in turn, each with a countdown (or, when only the date is known, the days left): an editor’s pick when there is one, then this week’s trending titles and the most awaited (ranked as above) among premieres, new seasons and films with a known day or time, and shows already airing whose next episode is within a week. Anything with only a year, season or no date stays out. You can pin any title with an upcoming release there instead; that choice stays in your browser and is never sent to us.</li>
      </ul>

      <h2 id="privacy">Privacy</h2>
      <p>No accounts, cookies or ads, and page views are counted anonymously; your follows stay in this browser. The <Link href="/privacy">privacy page</Link> has the details, and the <Link href="/terms">terms of use</Link> are short.</p>

      <h2 id="corrections">Report a correction</h2>
      <p>Spotted a wrong date, time or source? <a href={CORRECTIONS_URL} rel="noopener noreferrer">Report it here</a>, with a link to the source if you have one.</p>
    </main>
  );
}
