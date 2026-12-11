'use client';

import { SHELF_LABEL, SHELVES, type Shelf } from '../lib/lists';
import type { Anime } from '../lib/types';
import { useLists } from './useLists';

/**
 * Save a title to one of the visitor's lists: continue watching, plan to watch, completed or dropped. A native select, so it works the same
 * with a keyboard, a screen reader and a phone's own picker. Independent of Follow.
 */
export function ShelfPicker({ anime, title }: { anime: Pick<Anime, 'id' | 'slug' | 'posterPath'>; title: string }) {
  const { lists, ready, shelve } = useLists();
  const shelf = lists[anime.id]?.shelf ?? '';
  return (
    <label className={shelf ? 'shelf-picker shelf-picker-set' : 'shelf-picker'}>
      <span className="sr-only">List for {title}</span>
      <select value={shelf} disabled={!ready} onChange={(e) => shelve(anime, title, (e.target.value || null) as Shelf | null)}>
        <option value="">{shelf ? 'Remove from list' : 'Add to list'}</option>
        {SHELVES.map((s) => <option key={s} value={s}>{SHELF_LABEL[s]}</option>)}
      </select>
    </label>
  );
}
