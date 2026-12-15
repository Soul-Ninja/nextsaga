'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { episodeLabel, shortWhere, STATUS_LABEL, titleOf, whenLabel, type UniverseItem } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';

/**
 * A title with its next release, as shown on Horizon, My Universe and search: poster, title, when (with the episode),
 * where, and Follow at the end of the row. The same shape as a Radar row, so every list on the site reads alike.
 * `compact` drops the poster for narrow spots such as the home page sidebar.
 */
export function ReleaseCard({ item, zone, compact, extra }: { item: UniverseItem; zone: string; compact?: boolean; extra?: ReactNode }) {
  const { anime, next, dateChanged } = item;
  const title = titleOf(anime);
  return (
    <li className={compact ? 'card release-row release-row-compact' : 'card release-row'}>
      {!compact && <Poster anime={anime} size="w154" title={title} />}
      <div className="row-body">
        <h3 className="row-title"><Link prefetch={false} href={`/anime/${anime.slug}`}>{title}</Link></h3>
        {next ? (
          <>
            <p className="row-when">
              {[whenLabel(next, zone), episodeLabel(next)].filter(Boolean).join(' · ')}
              {dateChanged && <span className="badge">Date changed</span>}
            </p>
            <p className="row-meta">{shortWhere(next)}{next.status !== 'SCHEDULED' && ` · ${STATUS_LABEL[next.status]}`}</p>
          </>
        ) : (
          <p className="row-meta">Nothing new announced</p>
        )}
      </div>
      {extra ? <div className="row-actions">{extra}<FollowButton animeId={anime.id} title={title} /></div> : <FollowButton animeId={anime.id} title={title} />}
    </li>
  );
}
