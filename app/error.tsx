'use client'; // error boundaries must be Client Components

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CORRECTIONS_URL } from '../lib/site';
import { Television, type TvPhase } from './Television';

// A failed retry mounts a fresh error page, so the last attempt is remembered outside the component.
let lastRetuneAt = 0;
const RETUNE_MS = 950; // length of the power-cycle in globals.css (tv-power-cycle)

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [phase, setPhase] = useState<TvPhase>('static');
  const [stillFailing, setStillFailing] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : undefined;

  useEffect(() => {
    console.error(error);
    // Shown after mount (not during render) so server and browser render the same first frame.
    if (Date.now() - lastRetuneAt < 5000) setStillFailing(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, [error]);
  useEffect(() => () => clearTimeout(settle.current), []);

  function tryAgain() {
    lastRetuneAt = Date.now();
    setPhase('static');
    retry();
  }

  function retune() {
    if (phase === 'retuning') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return tryAgain();
    setPhase('retuning');
    // A timer, not animationend: the retry must happen even if the animation is paused or never plays.
    settle.current = setTimeout(tryAgain, RETUNE_MS);
  }

  return (
    <main className="signal-lost">
      <Television label="NO SIGNAL" phase={phase} />
      <h1>We lost the signal</h1>
      <p>Something went wrong while loading this page. Your followed titles are safe in this browser.</p>
      <p className="signal-status" role="status">
        {phase === 'retuning' ? 'Retuning…' : stillFailing ? 'Still no signal. Give it a minute, then try again.' : ''}
      </p>
      <div className="signal-actions">
        <button type="button" className="follow" onClick={retune} disabled={phase === 'retuning'}>Retune</button>
        <Link href="/" className="signal-link">Go to the Radar</Link>
      </div>
      <p className="meta">
        Keeps happening? <a href={CORRECTIONS_URL} rel="noopener noreferrer">Report it</a>
        {digest && <> and mention reference <code>{digest}</code></>}.
      </p>
    </main>
  );
}
