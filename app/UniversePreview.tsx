'use client';

import Link from 'next/link';
import { withFollowTitles } from '../lib/follows';
import { daysUntil, releaseLabel, tileWhen } from '../lib/showcase';
import { shortWhere, span, titleOf, upcomingFor, type UniverseItem } from '../lib/universe';
import { Poster } from './Poster';
import { useSeed } from './SeedProvider';
import { useFollows } from './useFollows';
import { useViewer } from './useViewer';

const PREVIEW_SIZE = 3;

/** "Today", "Tomorrow", "in 5 days": only when the release day is known, so an approximate window never gets one. */
function relativeDay(days: number | null): string | null {
  if (days === null || days < 0) return null;
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`;
}

/** One followed title: poster, title, what comes next and where, and the date at the source's precision on the right. */
function PreviewRow({ item, zone, now }: { item: UniverseItem; zone: string; now: string }) {
  const { anime, next, dateChanged } = item;
  const title = titleOf(anime);
  const soon = next ? relativeDay(daysUntil(next, now, zone)) : null;
  return (
    <li>
      <Link href={`/anime/${anime.slug}`} className="preview-link">
        <Poster anime={anime} size="w154" title={title} />
        <span className="preview-text">
          <span className="preview-title">{title}</span>
          <span className="preview-meta">
            {next ? `${releaseLabel({ ...item, next })} · ${shortWhere(next)}` : 'Nothing new announced'}
          </span>
          {dateChanged && <span className="badge preview-badge">Date changed</span>}
        </span>
        {next && (
          <span className="preview-when">
            <span className="preview-date">{tileWhen(next, zone)}</span>
            {soon && <span className="preview-soon">{soon}</span>}
          </span>
        )}
      </Link>
    </li>
  );
}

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
      <ul className="preview-list">
        {items.slice(0, PREVIEW_SIZE).map((item) => <PreviewRow key={item.anime.id} item={item} zone={view.zone} now={view.now} />)}
      </ul>
      <p className="more"><Link href="/my-universe">See all {items.length} in My Universe</Link></p>
    </section>
  );
}
