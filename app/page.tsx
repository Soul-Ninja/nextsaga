import { Apex } from './Apex';
import { AnticipatedRail, Explore, MoreRails } from './Discover';
import { Radar } from './Radar';
import { UniversePreview } from './UniversePreview';

export default function Home() {
  const builtAt = new Date().toISOString();
  return (
    <main className="home">
      <h1 className="sr-only">Nextwatch: upcoming anime and releases in your local time</h1>
      <Apex builtAt={builtAt} />
      <AnticipatedRail builtAt={builtAt} />
      <div className="home-split">
        <Radar builtAt={builtAt} />
        <aside className="home-aside" aria-label="More ways in">
          <UniversePreview builtAt={builtAt} />
          <Explore builtAt={builtAt} />
        </aside>
      </div>
      <MoreRails builtAt={builtAt} />
    </main>
  );
}
