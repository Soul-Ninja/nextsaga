'use client';

import { useSyncExternalStore } from 'react';
import { FOLLOWS_KEY, FOLLOW_TITLES_KEY, parseFollows, parseFollowTitles, toggleFollow, type FollowTitles } from '../lib/follows';

interface FollowState {
  ids: string[];
  titles: FollowTitles;
  ready: boolean; // false on the server and during hydration, when the browser's list is not known yet
}

const SERVER_STATE: FollowState = { ids: [], titles: {}, ready: false };
let state: FollowState | null = null;
const listeners = new Set<() => void>();

function read(): FollowState {
  try {
    return { ids: parseFollows(localStorage.getItem(FOLLOWS_KEY)), titles: parseFollowTitles(localStorage.getItem(FOLLOW_TITLES_KEY)), ready: true };
  } catch {
    return { ids: [], titles: {}, ready: true }; // storage blocked (e.g. some private modes)
  }
}

function publish(next: FollowState) {
  state = next;
  listeners.forEach((listener) => listener());
}

// Another tab changed the list: adopt it so our next write does not overwrite theirs.
function onStorage(event: StorageEvent) {
  if (event.key === FOLLOWS_KEY || event.key === FOLLOW_TITLES_KEY || event.key === null) publish(read());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => (state ??= read());
const getServerSnapshot = () => SERVER_STATE;

type Label = FollowTitles[string];

function toggle(animeId: string, label?: Label) {
  const ids = toggleFollow(getSnapshot().ids, animeId);
  const titles = Object.fromEntries(Object.entries({ ...getSnapshot().titles, ...(label ? { [animeId]: label } : {}) }).filter(([id]) => ids.includes(id)));
  try {
    localStorage.setItem(FOLLOWS_KEY, JSON.stringify(ids));
    localStorage.setItem(FOLLOW_TITLES_KEY, JSON.stringify(titles));
  } catch {
    // Storage unavailable: the follow still works for this session.
  }
  publish({ ids, titles, ready: true });
}

/** Follows a title if it is not followed yet; never unfollows. */
const follow = (animeId: string, label?: Label) => { if (!getSnapshot().ids.includes(animeId)) toggle(animeId, label); };

/**
 * Refreshes a followed title's stored label (title, link, poster, genres) from the page being viewed, so follows saved before
 * posters were stored, or whose poster changed, show the current one in My Universe. Writes only when something differs.
 */
function remember(animeId: string, label: Label) {
  const { ids, titles } = getSnapshot();
  const old = titles[animeId];
  if (!ids.includes(animeId) || JSON.stringify(old) === JSON.stringify(label)) return;
  const next = { ...titles, [animeId]: label };
  try {
    localStorage.setItem(FOLLOW_TITLES_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the label still shows for this visit.
  }
  publish({ ids, titles: next, ready: true });
}

/** Replaces the follow list wholesale, for restoring a backup (already merged with what is here). */
function restore(ids: string[], titles: FollowTitles) {
  try {
    localStorage.setItem(FOLLOWS_KEY, JSON.stringify(ids));
    localStorage.setItem(FOLLOW_TITLES_KEY, JSON.stringify(titles));
  } catch {
    // Storage unavailable: the restored follows still show for this visit.
  }
  publish({ ids, titles, ready: true });
}

/** One shared follow list for every component, kept in this browser's localStorage. */
export function useFollows() {
  return { ...useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot), toggle, follow, remember, restore };
}
