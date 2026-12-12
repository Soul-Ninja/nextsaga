'use client';

import Link from 'next/link';
import { NextRow } from './Personal';
import { useMine } from './useMine';
import { useViewer } from './useViewer';

const PREVIEW_SIZE = 3;

/** The soonest followed releases beside the Radar, shown only once something is followed. */
export function UniversePreview({ builtAt }: { builtAt: string }) {
  const view = useViewer(builtAt);
  const mine = useMine(view.now);
  const items = mine.ready ? mine.next() : [];
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="preview-heading" className="day universe-preview">
      <h2 id="preview-heading">Your next releases</h2>
      <ul className="preview-list">
        {items.slice(0, PREVIEW_SIZE).map((item) => <NextRow key={item.anime.id} item={item} zone={view.zone} now={view.now} />)}
      </ul>
      <p className="more"><Link href="/my-universe">See all {items.length} in My Universe</Link></p>
    </section>
  );
}
