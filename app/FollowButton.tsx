'use client';

import { useEffect } from 'react';
import { POSTER } from '../lib/follows';
import { tagsOf } from '../lib/genres';
import { useFollows } from './useFollows';
import { useSeed } from './SeedProvider';

/** One-click follow. `primary` is the filled style used once per page, in the hero. */
export function FollowButton({ animeId, title, primary }: { animeId: string; title: string; primary?: boolean }) {
  const { ids, ready, toggle, remember } = useFollows();
  const anime = useSeed().anime.find((a) => a.id === animeId);
  const following = ids.includes(animeId);
  // Title, link, poster and genres are kept with the follow, so My Universe and suggestions work for titles that leave the schedule.
  const label = anime && { title, slug: anime.slug, ...(anime.posterPath && POSTER.test(anime.posterPath) && { posterPath: anime.posterPath }), ...(tagsOf(anime).length > 0 && { tags: tagsOf(anime) }) };
  const labelKey = label && JSON.stringify(label);
  useEffect(() => {
    if (following && labelKey) remember(animeId, JSON.parse(labelKey));
  }, [following, animeId, labelKey, remember]);
  return (
    <button type="button" className={primary ? 'follow follow-primary' : 'follow'} aria-pressed={following} disabled={!ready}
      onClick={() => toggle(animeId, label)}>
      {following ? 'Following' : 'Follow'}
      <span className="sr-only"> {title}</span>
    </button>
  );
}
