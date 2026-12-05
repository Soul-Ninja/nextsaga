'use client';

import Link from 'next/link';
import { span, upcomingFor } from '../lib/universe';
import { withFollowTitles } from '../lib/follows';
import { ReleaseCard } from './ReleaseCard';
import { useSeed } from './SeedProvider';
import { useFollows } from './useFollows';
import { useViewer } from './useViewer';

const PREVIEW_SIZE = 3;

/** Home-page glimpse of My Universe: the soonest followed releases, shown only once something is followed. */
export function UniversePreview({ builtAt }: { builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const { ids, titles, ready } = useFollows();
  if (!ready) return null; // the browser's follow list is unknown until hydration; render nothing rather than a wrong empty state

  const startOf = (w?: Parameters<typeof span>[0]) => (w && span(w)?.[0]) || '\uffff';
  const items = upcomingFor(withFollowTitles(seed, titles), ids, view.now).sort((a, b) => startOf(a.next?.window).localeCompare(startOf(b.next?.window)));

  // Nothing followed yet: say nothing here. The Follow buttons and My Universe's own page already invite it.
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="preview-heading" className="day universe-preview">
      <h2 id="preview-heading">Your next releases</h2>
      <ul className="cards">
        {items.slice(0, PREVIEW_SIZE).map((item) => <ReleaseCard key={item.anime.id} item={item} zone={view.zone} compact />)}
      </ul>
      <p className="more"><Link href="/my-universe">See all {items.length} in My Universe</Link></p>
    </section>
  );
}
