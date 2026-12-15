'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/radar', path: '/radar', label: 'Radar' },
  { href: '/horizon', path: '/horizon', label: 'Horizon' },
  { href: '/news', path: '/news', label: 'News' },
  { href: '/my-universe', path: '/my-universe', label: 'My Universe' },
];

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="main-nav">
        {LINKS.map(({ href, path, label }) => (
          <li key={href}>
            <Link prefetch={false} href={href} aria-current={pathname === path ? 'page' : undefined}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
