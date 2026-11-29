'use client';

import { useFollows } from './useFollows';
import { useSeed } from './SeedProvider';

/** One-click follow. `primary` is the filled style used once per page, in the hero. */
export function FollowButton({ animeId, title, primary }: { animeId: string; title: string; primary?: boolean }) {
  const { ids, ready, toggle } = useFollows();
  const anime = useSeed().anime.find((a) => a.id === animeId);
  const following = ids.includes(animeId);
  return (
    <button type="button" className={primary ? 'follow follow-primary' : 'follow'} aria-pressed={following} disabled={!ready}
      onClick={() => toggle(animeId, anime ? { title, slug: anime.slug } : undefined)}>
      {following ? 'Following' : 'Follow'}
      <span className="sr-only"> {title}</span>
    </button>
  );
}
