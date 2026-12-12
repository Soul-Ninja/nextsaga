'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HomeSkeleton, ListSkeleton, TitleSkeleton } from './Skeleton';

// The skeleton for the page a link leads to, or null for pages that appear at once (About, Privacy...).
function skeletonFor(path: string) {
  if (path === '/') return <HomeSkeleton />;
  if (path === '/radar') return <ListSkeleton what="this week’s releases" />;
  if (path === '/horizon') return <ListSkeleton what="Horizon" />;
  if (path === '/news') return <ListSkeleton what="news" />;
  if (path === '/search') return <ListSkeleton what="search results" />;
  if (/^\/anime\/[^/]+\/season\/[^/]+$/.test(path)) return <ListSkeleton what="episodes" />;
  if (/^\/anime\/[^/]+$/.test(path)) return <TitleSkeleton />;
  return null;
}

// Fast navigations (prefetched pages) finish within this and never show a skeleton; the old page stays until then.
const SHOW_AFTER_MS = 150;
// shortcut: a navigation that never finishes stops showing its skeleton after 15 s; the old page is still underneath.
const GIVE_UP_MS = 15_000;

/**
 * Shows the coming page's skeleton while moving between pages inside the site, in place of the page being left.
 * Only after a click on an internal link to a different page: filters on the same page, new tabs, downloads and
 * modified clicks are left alone. Hidden again as soon as the new page arrives.
 */
export function NavSkeleton() {
  const pathname = usePathname();
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.target || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setPending({ to: url.pathname, from: location.pathname });
    };
    // Capture phase: next/link cancels the click's default action to navigate in place, so this must see it first.
    document.addEventListener('click', onClick, true);
    // Back or forward while a click is still loading cancels it: the browser is now going somewhere else.
    const onPop = () => setPending(null);
    window.addEventListener('popstate', onPop);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('popstate', onPop); };
  }, []);

  // The page changed (the click's page arrived, or back/forward went elsewhere): forget the click, or coming back
  // to the page it started from would show its skeleton again with nothing left to clear it.
  if (pending && pending.from !== pathname) setPending(null);
  const showing = pending && pending.from === pathname ? pending : null;
  const target = showing && skeletonFor(showing.to) ? showing.to : null;
  useEffect(() => {
    if (!target) return;
    const show = setTimeout(() => { setVisible(true); document.documentElement.setAttribute('data-navigating', ''); }, SHOW_AFTER_MS);
    const giveUp = setTimeout(() => setPending(null), GIVE_UP_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(giveUp);
      setVisible(false);
      document.documentElement.removeAttribute('data-navigating');
    };
  }, [target]);

  return target && visible ? <div className="skeleton-shell">{skeletonFor(target)}</div> : null;
}
