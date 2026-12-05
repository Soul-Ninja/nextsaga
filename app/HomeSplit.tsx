'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

const PHONE = '(max-width: 40rem)';
const subscribePhone = (onChange: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
// Server and first render: not a phone, so both panels render and nothing is hidden before JavaScript runs.
const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);

type Tab = 'radar' | 'top10';
// Links into either panel (the header's "Radar", a title page's "#3 in trending") open the right tab.
const tabForHash = (hash: string): Tab | null =>
  hash === '#trending' ? 'top10' : hash === '#radar' || hash.startsWith('#day-') ? 'radar' : null;

/**
 * The Radar with the Top 10 beside it. On laptops and tablets both show (side by side, or stacked). On phones they
 * become two tabs, Radar first, so the Top 10 is one tap away instead of below a whole day's schedule. Follows
 * ("Your next releases") stay visible under either tab. Without JavaScript both panels simply stack.
 */
export function HomeSplit({ radar, top10, universe, hasTop10 }: { radar: ReactNode; top10: ReactNode; universe: ReactNode; hasTop10: boolean }) {
  const phone = usePhone();
  const tabs = phone && hasTop10;
  const [tab, setTab] = useState<Tab>('radar');

  useEffect(() => {
    const sync = () => { const t = tabForHash(window.location.hash); if (t) setTab(t); };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  return (
    <div className="home-split">
      {tabs && (
        <div className="home-tabs segmented" role="tablist" aria-label="This week">
          {(['radar', 'top10'] as const).map((t) => (
            <button key={t} type="button" role="tab" id={`tab-${t}`} aria-controls={`panel-${t}`} aria-selected={tab === t}
              tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
              onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const next = t === 'radar' ? 'top10' : 'radar'; setTab(next); document.getElementById(`tab-${next}`)?.focus(); } }}>
              {t === 'radar' ? 'Radar' : 'Top 10'}
            </button>
          ))}
        </div>
      )}
      <div className="home-main" id="panel-radar" {...(tabs && { role: 'tabpanel', 'aria-labelledby': 'tab-radar', hidden: tab !== 'radar' })}>
        {radar}
      </div>
      <aside className="home-aside" aria-label="Trending and your follows">
        {hasTop10 && <div id="panel-top10" {...(tabs && { role: 'tabpanel', 'aria-labelledby': 'tab-top10', hidden: tab !== 'top10' })}>{top10}</div>}
        {universe}
      </aside>
    </div>
  );
}
