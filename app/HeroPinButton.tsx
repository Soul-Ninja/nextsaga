'use client';

import { useHeroPin } from './useHeroPin';

/** Pins a title to the home-page hero (or unpins it), in this browser only. Offered only for titles with an upcoming release. */
export function HeroPinButton({ animeId, title }: { animeId: string; title: string }) {
  const { pin, ready, setPin } = useHeroPin();
  const pinned = pin === animeId;
  return (
    <button type="button" className="btn pin-toggle" aria-pressed={pinned} disabled={!ready} onClick={() => setPin(pinned ? null : animeId)}>
      <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M9 4h6l-1 6 3.5 3.5h-11L10 10zM12 13.5V20" /></svg>
      {pinned ? 'Pinned to home page' : 'Pin to home page'}
      <span className="sr-only">: show {title} and its countdown at the top of the home page</span>
    </button>
  );
}
