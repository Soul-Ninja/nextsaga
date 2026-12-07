'use client';

import { useSyncExternalStore } from 'react';
import { HERO_PIN_KEY, parseHeroPin } from '../lib/heroPin';

let pin: string | null | undefined; // undefined until first read
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return parseHeroPin(localStorage.getItem(HERO_PIN_KEY));
  } catch {
    return null; // storage blocked
  }
}

function publish(next: string | null) {
  pin = next;
  listeners.forEach((listener) => listener());
}

// Another tab pinned or reset: follow it.
function onStorage(event: StorageEvent) {
  if (event.key === HERO_PIN_KEY || event.key === null) publish(read());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => (pin === undefined ? (pin = read()) : pin);
const noSubscription = () => () => {};

function setPin(animeId: string | null) {
  try {
    if (animeId) localStorage.setItem(HERO_PIN_KEY, JSON.stringify(animeId));
    else localStorage.removeItem(HERO_PIN_KEY);
  } catch {
    // Storage unavailable: the choice still holds for this visit.
  }
  publish(animeId);
}

/** The title pinned to the home-page hero, if any. `ready` is false on the server, when the browser's choice is unknown. */
export function useHeroPin() {
  const value = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  return { pin: value, ready, setPin };
}
