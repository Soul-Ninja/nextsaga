'use client';

import { useSyncExternalStore } from 'react';
import { LISTS_KEY, parseLists, setShelf, type Lists, type Shelf } from '../lib/lists';
import type { Anime } from '../lib/types';

// The same shape as useFollows: one shared copy of the browser's saved lists for every component on the page.
interface ListsState { lists: Lists; ready: boolean }

const SERVER_STATE: ListsState = { lists: {}, ready: false };
let state: ListsState | null = null;
const listeners = new Set<() => void>();

function read(): ListsState {
  try {
    return { lists: parseLists(localStorage.getItem(LISTS_KEY)), ready: true };
  } catch {
    return { lists: {}, ready: true }; // storage blocked (e.g. some private modes)
  }
}

function publish(next: ListsState) {
  state = next;
  listeners.forEach((listener) => listener());
}

// Another tab changed the lists: adopt them so our next write does not overwrite theirs.
function onStorage(event: StorageEvent) {
  if (event.key === LISTS_KEY || event.key === null) publish(read());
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

function save(lists: Lists) {
  try {
    localStorage.setItem(LISTS_KEY, JSON.stringify(lists));
  } catch {
    // Storage unavailable: the choice still holds for this visit.
  }
  publish({ lists, ready: true });
}

const shelve = (anime: Pick<Anime, 'id' | 'slug' | 'posterPath'>, title: string, shelf: Shelf | null) =>
  save(setShelf(getSnapshot().lists, anime, title, shelf, new Date().toISOString()));

/** The visitor's saved lists (plan to watch, watched, dropped), kept in this browser's localStorage. */
export function useLists() {
  return { ...useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot), shelve, replace: save };
}
