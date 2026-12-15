'use client';

import { SHELF_LABEL, SHELVES, type ListedAnime, type Shelf } from '../lib/lists';
import { followLabel } from '../lib/follows';
import { useFollows } from './useFollows';
import { useLists } from './useLists';

/**
 * Save a title to one of the visitor's lists: continue watching, plan to watch, completed or dropped. A native select, so it works the same
 * with a keyboard, a screen reader and a phone's own picker. Continue watching and Plan to watch also follow the title, so it
 * shows up on the Radar and in My Universe; nothing here ever unfollows.
 */
export function ShelfPicker({ anime, title }: { anime: ListedAnime; title: string }) {
  const { lists, ready, shelve } = useLists();
  const { follow } = useFollows();
  const shelf = lists[anime.id]?.shelf ?? '';
  return (
    <label className={shelf ? 'shelf-picker shelf-picker-set' : 'shelf-picker'}>
      <span className="sr-only">List for {title}</span>
      <select value={shelf} disabled={!ready} onChange={(e) => {
        const next = (e.target.value || null) as Shelf | null;
        shelve(anime, title, next);
        if (next === 'watching' || next === 'plan') follow(anime.id, followLabel(anime, title));
      }}>
        <option value="">{shelf ? 'Remove from list' : 'Add to list'}</option>
        {SHELVES.map((s) => <option key={s} value={s}>{SHELF_LABEL[s]}</option>)}
      </select>
    </label>
  );
}
