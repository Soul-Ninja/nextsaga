'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/#radar', path: '/', label: 'Radar' }, // the Radar sits below the home-page hero
  { href: '/horizon', path: '/horizon', label: 'Horizon' },
  { href: '/my-universe', path: '/my-universe', label: 'My Universe' },
];

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="main-nav">
        {LINKS.map(({ href, path, label }) => (
          <li key={href}>
            <Link href={href} aria-current={pathname === path ? 'page' : undefined}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
