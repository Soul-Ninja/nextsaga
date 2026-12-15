import { WithSeed } from '../WithSeed';
import type { Metadata } from 'next';
import { loadAllTime, loadTrending } from '../../lib/data';
import { HomeSplit } from '../HomeSplit';
import { Radar } from '../Radar';
import { Top10 } from '../Top10';
import { UniversePreview } from '../UniversePreview';

export const metadata: Metadata = {
  title: 'Radar · Nextsaga',
  description: 'This week’s anime episodes and premieres, grouped by day in your own time zone.',
};

/** The Radar on a page of its own, so the header's "Radar" opens it instead of scrolling the home page. */
export default async function RadarPage() {
  const builtAt = new Date().toISOString();
  const [week, allTime] = await Promise.all([loadTrending(), loadAllTime()]);
  return (
    <WithSeed>
    <main className="home">
      <h1 className="sr-only">Radar: this week’s anime releases in your local time</h1>
      <HomeSplit
        radar={<Radar builtAt={builtAt} />}
        top10={<Top10 week={week} allTime={allTime} />}
        universe={<UniversePreview builtAt={builtAt} />}
        hasTop10={week.length > 0 || allTime.length > 0}
      />
    </main>
    </WithSeed>
  );
}
