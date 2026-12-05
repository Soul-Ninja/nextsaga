import { loadTrending, loadTrendingToday } from '../lib/data';
import { Apex } from './Apex';
import { AnticipatedRail, Explore, MoreRails } from './Discover';
import { Radar } from './Radar';
import { Top10 } from './Top10';
import { UniversePreview } from './UniversePreview';

/**
 * The home page answers three questions in order: what is coming next (the hero), what airs this week (the Radar,
 * with the Top 10 of what fans are into right now beside it), then what to look forward to (Most anticipated and the
 * rails), with ways into Horizon by season and genre.
 */
export default async function Home() {
  const builtAt = new Date().toISOString();
  // Both are empty with fictional data or if TMDB is down: the Top 10 then does not render.
  const [week, day] = await Promise.all([loadTrending(), loadTrendingToday()]);
  return (
    <main className="home">
      <h1 className="sr-only">Nextsaga: upcoming anime and releases in your local time</h1>
      <Apex builtAt={builtAt} />
      <div className="home-split">
        <Radar builtAt={builtAt} />
        <aside className="home-aside" aria-label="Trending and your follows">
          <Top10 week={week} day={day} />
          <UniversePreview builtAt={builtAt} />
        </aside>
      </div>
      <AnticipatedRail builtAt={builtAt} />
      <Explore builtAt={builtAt} />
      <MoreRails builtAt={builtAt} />
    </main>
  );
}
