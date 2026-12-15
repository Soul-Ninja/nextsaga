import { WithSeed } from '../WithSeed';
import type { Metadata } from 'next';
import { loadNews } from '../../lib/data';
import { MyUniverse } from './MyUniverse';

export const metadata: Metadata = { title: 'My Universe · Nextsaga' };

export default async function MyUniversePage() {
  return (
    <WithSeed>
    <main className="wide">
      <MyUniverse news={await loadNews()} />
    </main>
    </WithSeed>
  );
}
