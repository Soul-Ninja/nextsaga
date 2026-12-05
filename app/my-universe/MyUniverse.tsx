'use client';

import Link from 'next/link';
import { upcomingFor } from '../../lib/universe';
import { withFollowTitles } from '../../lib/follows';
import { AnticipatedRail } from '../Discover';
import { ReleaseCard } from '../ReleaseCard';
import { useSeed } from '../SeedProvider';
import { useFollows } from '../useFollows';

function List() {
  const seed = useSeed();
  const { ids, titles, ready } = useFollows();
  if (!ready) return <p className="empty">Loading your follows…</p>;

  // Only reached in the browser (ready is false on the server), so the viewer's zone and clock are safe to read here.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const items = upcomingFor(withFollowTitles(seed, titles), ids, new Date().toISOString());
  if (items.length === 0) {
    // An empty list is the first visit for most people, so offer titles to follow right here instead of a dead end.
    return (
      <>
        <p className="empty">
          You’re not following anything yet. Follow a title and its next release, with any date change, shows up here.
          {' '}Start with the picks below, or <Link href="/#radar">browse this week’s Radar</Link>.
        </p>
        <AnticipatedRail builtAt={new Date().toISOString()} />
      </>
    );
  }

  return (
    <>
      <h2 className="sr-only">Titles you follow</h2>
      <ul className="cards">
        {items.map((item) => <ReleaseCard key={item.anime.id} item={item} zone={zone} />)}
      </ul>
    </>
  );
}

export function MyUniverse() {
  return (
    <section aria-labelledby="universe-heading">
      <h1 id="universe-heading">My Universe</h1>
      <p className="zone">Follows are saved in this browser only.</p>
      <List />
    </section>
  );
}
