'use client';

import Link from 'next/link';
import { STATUS_LABEL, titleOf, whenLabel, whereLabel, type UniverseItem } from '../lib/universe';
import { FollowButton } from './FollowButton';
import { Poster } from './Poster';

/** A title with its next release, as shown on Horizon and My Universe. */
export function ReleaseCard({ item, zone }: { item: UniverseItem; zone: string }) {
  const { anime, next, dateChanged } = item;
  const title = titleOf(anime);
  return (
    <li className="card">
      <Poster anime={anime} size="w154" title={title} />
      <div className="row-body">
      <h3><Link href={`/anime/${anime.slug}`}>{title}</Link></h3>
      {anime.format && <p className="meta">{anime.format === 'MOVIE' ? 'Movie' : anime.format}</p>}
      {next ? (
        <>
          <p>
            {whenLabel(next, zone)}
            {next.season !== undefined && ` · Season ${next.season}`}
            {next.episode !== undefined && ` · Episode ${next.episode}`}
            {dateChanged && <span className="badge">Date changed</span>}
          </p>
          <p className="meta">{whereLabel(next)}{next.status !== 'SCHEDULED' && ` · ${STATUS_LABEL[next.status]}`}</p>
        </>
      ) : (
        <p className="meta">No upcoming release loaded. Open the title for release details.</p>
      )}
      <div><FollowButton animeId={anime.id} title={title} /></div>
      </div>
    </li>
  );
}
