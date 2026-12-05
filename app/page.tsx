import { loadTrending } from '../lib/data';
import { Apex } from './Apex';
import { AnticipatedRail, Explore, MoreRails } from './Discover';
import { Radar } from './Radar';
import { TitleRail } from './TitleRail';
import { UniversePreview } from './UniversePreview';

export default async function Home() {
  const builtAt = new Date().toISOString();
  const trending = await loadTrending(); // empty with fictional data or if TMDB is down: the rail then does not render
  return (
    <main className="home">
      <h1 className="sr-only">Nextsaga: upcoming anime and releases in your local time</h1>
      <Apex builtAt={builtAt} />
      <AnticipatedRail builtAt={builtAt} />
      <div className="home-split">
        <Radar builtAt={builtAt} />
        <aside className="home-aside" aria-label="More ways in">
          <UniversePreview builtAt={builtAt} />
          <Explore builtAt={builtAt} />
        </aside>
      </div>
      <TitleRail id="trending-heading" title="Trending this week" items={trending.slice(0, 12)} ranked />
      <MoreRails builtAt={builtAt} />
    </main>
  );
}
