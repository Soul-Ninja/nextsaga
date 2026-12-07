'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';

// Fixed pseudo-random numbers, rounded, so the server and the browser draw exactly the same bars.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 100) / 100;
};
const BARS = 56;
const bell = (i: number) => Math.exp(-(((i - BARS / 2) / (BARS / 4.2)) ** 2)); // traffic piles up in the middle
const SKY = Array.from({ length: BARS }, (_, i) => ({
  h: Math.round((0.12 + 0.88 * bell(i) * (0.45 + 0.55 * rand(i, 1))) * 100) / 100,
  lo: Math.round((0.45 + 0.35 * rand(i, 2)) * 100) / 100,
  dur: Math.round((1.6 + 2.2 * rand(i, 3)) * 10) / 10,
  delay: -Math.round(4 * rand(i, 4) * 10) / 10,
}));
// What spills over the limit: red bars hanging under the line, only where the pile is high.
const SPILL = SKY.map((bar, i) => (bar.h > 0.42 && rand(i, 5) > 0.22 ? Math.round(bar.h * (0.5 + 0.5 * rand(i, 6)) * 100) / 100 : 0));

// The address the visitor asked for. When the proxy shows this page in place of another, the address bar keeps the
// original URL, so retrying means reloading it. The server cannot see that, so it links home until the page loads.
const noSubscription = () => () => {};
const useHere = () => useSyncExternalStore(noSubscription, () => location.pathname + location.search, () => null);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * "Too many requests": a skyline of requests piled against a red limit line, the overflow spilling under it.
 * The picture is decorative (aria-hidden); the message, the wait and the ways out are plain text and links.
 * With `retryAfter` (seconds, from the limiter) it counts down and then offers the retry; without it, it says to wait a minute.
 */
export function RateLimited({ retryAfter, retryHref, retryLabel }: { retryAfter?: number; retryHref?: string; retryLabel: string }) {
  const here = useHere();
  const href = retryHref ?? (here && here !== '/rate-limited' ? here : '/');
  const [left, setLeft] = useState(retryAfter ?? 0);
  const art = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!retryAfter) return;
    const end = Date.now() + retryAfter * 1000;
    const timer = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [retryAfter]);

  // No animation work in a background tab.
  useEffect(() => {
    const sync = () => art.current?.toggleAttribute('data-hidden', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  const waiting = retryAfter !== undefined && left > 0;
  return (
    <main className="overload-page">
      <div ref={art} className="overload" aria-hidden="true">
        <div className="ov-sky">
          {SKY.map((b, i) => (
            <span key={i} style={{ '--h': b.h, '--lo': b.lo, '--dur': `${b.dur}s`, '--delay': `${b.delay}s` } as CSSProperties} />
          ))}
        </div>
        <div className="ov-line"><span className="ov-scan" /></div>
        <div className="ov-spill">
          {SPILL.map((h, i) => (
            <span key={i} style={{ '--h': h, '--dur': `${SKY[i]!.dur * 1.6}s`, '--delay': `${SKY[i]!.delay}s` } as CSSProperties} />
          ))}
        </div>
        <p className="ov-code">429</p>
      </div>

      <h1>Too many requests</h1>
      <p>Lots of requests came from your connection in a short time, so new ones are on hold for a moment. Nothing is wrong with your follows or settings.</p>
      {retryAfter !== undefined ? (
        <p className="ov-wait">
          {waiting ? <>You can try again in <time className="ov-clock">{clock(left)}</time></> : 'You can try again now.'}
        </p>
      ) : (
        <p className="ov-wait">Wait about a minute, then try again.</p>
      )}
      {/* Only the end of the wait is announced, not every second of it. */}
      <p className="sr-only" aria-live="polite">{retryAfter !== undefined && !waiting ? 'You can try again now.' : ''}</p>
      <div className="signal-actions">
        {/* Always a real link, so it works without JavaScript; it only looks primary once the wait is over. */}
        <a className={waiting ? 'btn' : 'btn follow-primary'} href={href}>{retryLabel}</a>
        <Link className="btn" href="/">Go to the Radar</Link>
      </div>
    </main>
  );
}
