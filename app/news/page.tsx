import { WithSeed } from '../WithSeed';
import type { Metadata } from 'next';
import { loadNews } from '../../lib/data';
import { News } from './News';

export const metadata: Metadata = {
  title: 'News · Nextsaga',
  description: 'Anime, manga and manhwa news with its source on every story, and the titles you follow first.',
};

type Props = { searchParams: Promise<{ category?: string | string[] }> };

// Rendered per request so a category is in the HTML and works without JavaScript; the stories themselves are cached.
export default async function NewsPage({ searchParams }: Props) {
  const { category } = await searchParams;
  return (
    <WithSeed>
    <main className="wide">
      <News news={await loadNews(true)} category={Array.isArray(category) ? category[0] : category} builtAt={new Date().toISOString()} />
    </main>
    </WithSeed>
  );
}
