import type { Metadata } from 'next';
import Link from 'next/link';
import { Television } from './Television';

export const metadata: Metadata = { title: 'Not found · Nextwatch' };

export default function NotFound() {
  return (
    <main className="signal-lost">
      <Television label="NO CHANNEL" />
      <h1>Nothing on this channel</h1>
      <p>This page doesn’t exist, or the title is no longer listed.</p>
      <div className="signal-actions">
        <Link href="/" className="signal-link">Go to the Radar</Link>
        <Link href="/horizon" className="signal-link">Browse Horizon</Link>
      </div>
    </main>
  );
}
