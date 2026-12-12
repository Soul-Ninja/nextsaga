'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';

export const NOTICE_KEY = 'nextsaga:notice';

// Read once the page runs in a browser; the server and the first render show nothing, so it never flashes in and out.
const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
};
const seen = () => {
  try {
    return localStorage.getItem(NOTICE_KEY) === '1';
  } catch {
    return false; // storage blocked: show it, and remember the dismissal for this visit only
  }
};

/**
 * A one-time note that Nextsaga uses no cookies and counts page views anonymously (owner decisions 2026-12-09 and
 * 2026-12-12: it informs rather than asks). Not a modal: it never blocks the page, and closing it is remembered here only.
 */
export function PrivacyNotice() {
  const alreadySeen = useSyncExternalStore(subscribe, seen, () => true);
  const [closed, setClosed] = useState(false);
  if (alreadySeen || closed) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(NOTICE_KEY, '1');
    } catch {
      // storage blocked: closed for this visit
    }
  };
  return (
    <aside className="notice" aria-label="Privacy notice">
      <p>Nextsaga uses no cookies and no ads, and counts page views anonymously. Your follows stay in this browser. <Link href="/privacy">Privacy</Link></p>
      <button type="button" className="btn" onClick={close}>Got it</button>
    </aside>
  );
}
