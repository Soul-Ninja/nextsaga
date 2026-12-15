import { WithSeed } from './WithSeed';
import { loadAllTime, loadNews, loadTrending } from '../lib/data';
import { Apex } from './Apex';
import { HomeSplit } from './HomeSplit';
import { AnticipatedRail, Explore, ManhwaRail, MoreRails } from './Discover';
import { ForYou, LatestNews, PickedForYou } from './Personal';
import { Radar } from './Radar';
import { Top10 } from './Top10';

/**
 * The home page: what is coming next (the hero), the visitor's own follows, then what everyone is waiting for, what
 * airs this week (the Radar) beside what fans are into right now (the Top 10), manhwa adaptations, picks based on their
 * titles, news, and ways into Horizon. The personal sections render only for someone who follows or has listed something.
 */
export default async function Home() {
  const builtAt = new Date().toISOString();
  // Both are empty with fictional data or if TMDB is down: the Top 10 then does not render.
  const [week, allTime, news] = await Promise.all([loadTrending(), loadAllTime(), loadNews()]);
  const trending = week.map((t) => t.id); // this week's trending anime, in rank order, for the hero
  return (
    <WithSeed>
    <main className="home">
      <h1 className="sr-only">Nextsaga: upcoming anime and releases in your local time</h1>
      <Apex builtAt={builtAt} trending={trending} />
      <ForYou builtAt={builtAt} news={news} />
      <AnticipatedRail builtAt={builtAt} trending={trending} />
      <HomeSplit
        radar={<Radar builtAt={builtAt} />}
        top10={<Top10 week={week} allTime={allTime} />}
        universe={null} // "For you" above already lists them
        hasTop10={week.length > 0 || allTime.length > 0}
      />
      <ManhwaRail builtAt={builtAt} />
      <PickedForYou builtAt={builtAt} />
      <LatestNews builtAt={builtAt} news={news} />
      <Explore builtAt={builtAt} />
      <MoreRails builtAt={builtAt} trending={trending} />
    </main>
    </WithSeed>
  );
}
