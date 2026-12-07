'use client';

import { useHeroPin } from './useHeroPin';

/** Pins a title to the home-page hero (or unpins it), in this browser only. Offered only for titles with an upcoming release. */
export function HeroPinButton({ animeId, title }: { animeId: string; title: string }) {
  const { pin, ready, setPin } = useHeroPin();
  const pinned = pin === animeId;
  return (
    <button type="button" className="btn pin-toggle" aria-pressed={pinned} disabled={!ready} onClick={() => setPin(pinned ? null : animeId)}>
      <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M8.5 3h7M10 3v6l-3.5 4.5h11L14 9V3M12 13.5V21" /></svg>
      {pinned ? 'Pinned to home page' : 'Pin to home page'}
      <span className="sr-only">: show {title} and its countdown at the top of the home page</span>
    </button>
  );
}
