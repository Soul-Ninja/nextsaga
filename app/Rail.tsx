'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { regionName, releaseType, RELEASE_TYPE_LABEL, tileWhen, type Highlight } from '../lib/showcase';
import { titleOf } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';

/**
 * A horizontally scrolling row of poster tiles. It is a plain list: on a phone it swipes, with a keyboard Tab moves
 * through the titles and the browser scrolls each into view.
 */
export function Rail({ id, title, note, more, items, zone }: {
  id: string; title: string; note?: ReactNode; more?: { href: string; label: string }; items: Highlight[]; zone: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="rail-section" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id}>{title}</h2>
        {more && <Link className="section-more" href={more.href}>{more.label}</Link>}
      </div>
      {note && <p className="meta section-note">{note}</p>}
      <ul className="rail">
        {items.map((item) => <ReleaseTile key={item.anime.id} item={item} zone={zone} />)}
      </ul>
    </section>
  );
}

/** One poster tile: art, title, date, what kind of release and where, Follow. Shared by rails and Horizon's grids. */
export function ReleaseTile({ item, zone }: { item: Highlight; zone: string }) {
  const name = titleOf(item.anime);
  const type = releaseType(item);
  return (
    <li className="tile">
      <Link prefetch={false} href={`/anime/${item.anime.slug}`} className="tile-link">
        <Poster anime={item.anime} size="w342" title={name} />
        <span className="tile-title">{name}</span>
      </Link>
      <p className="tile-when">{tileWhen(item.next, zone)}</p>
      <p className="meta tile-meta">
        {[type && (item.next.season && item.next.season > 1 ? `Season ${item.next.season}` : RELEASE_TYPE_LABEL[type]), regionName(item.next)]
          .filter(Boolean).join(' · ')}
      </p>
      <FollowButton animeId={item.anime.id} title={name} />
    </li>
  );
}
