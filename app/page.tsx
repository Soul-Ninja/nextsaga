import { loadAllTime, loadTrending } from '../lib/data';
import { Apex } from './Apex';
import { HomeSplit } from './HomeSplit';
import { AnticipatedRail, Explore, MoreRails } from './Discover';
import { Radar } from './Radar';
import { Top10 } from './Top10';
import { UniversePreview } from './UniversePreview';

/**
 * The home page: what is coming next (the hero and Most anticipated), then what airs this week (the Radar) beside
 * what fans are into right now (the Top 10), then ways into Horizon by season and genre, and the poster rails.
 */
export default async function Home() {
  const builtAt = new Date().toISOString();
  // Both are empty with fictional data or if TMDB is down: the Top 10 then does not render.
  const [week, allTime] = await Promise.all([loadTrending(), loadAllTime()]);
  const trending = week.map((t) => t.id); // this week's trending anime, in rank order, for the hero
  return (
    <main className="home">
      <h1 className="sr-only">Nextsaga: upcoming anime and releases in your local time</h1>
      <Apex builtAt={builtAt} trending={trending} />
      <AnticipatedRail builtAt={builtAt} trending={trending} />
      <HomeSplit
        radar={<Radar builtAt={builtAt} />}
        top10={<Top10 week={week} allTime={allTime} />}
        universe={<UniversePreview builtAt={builtAt} />}
        hasTop10={week.length > 0 || allTime.length > 0}
      />
      <Explore builtAt={builtAt} />
      <MoreRails builtAt={builtAt} trending={trending} />
    </main>
  );
}
