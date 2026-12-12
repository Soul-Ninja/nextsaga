import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { withAnnouncedSeasons } from '../../../lib/anilist';
import { loadAnimeSeed, loadAniList, loadDiscovery, loadSeed, loadTitleExtras, loadTrending, loadWikidata, retryPageSoon } from '../../../lib/data';
import { titleOf } from '../../../lib/universe';
import { AnimeDetail } from './AnimeDetail';
import { SeedProvider } from '../../SeedProvider';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = true; // search can resolve TMDB IDs that were not in the build-time selection
export const generateStaticParams = async () => (await loadSeed()).anime.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const seed = await loadAnimeSeed(slug).catch(() => null);
  const anime = seed?.anime.find((a) => a.slug === slug);
  return { title: anime ? `${titleOf(anime)} · Nextsaga` : 'Not found · Nextsaga' };
}

export default async function AnimePage({ params }: Props) {
  const { slug } = await params;
  let seed;
  try {
    seed = await loadAnimeSeed(slug);
  } catch {
    await retryPageSoon(); // an outage must not stay on the cached page for hours
    return <main><h1>Release details unavailable</h1><p role="alert">Release details could not be loaded. <Link href={`/anime/${encodeURIComponent(slug)}`}>Try again</Link>. Your saved follows have not changed.</p></main>;
  }
  const anime = seed?.anime.find((a) => a.slug === slug);
  if (!seed || !anime) notFound();
  // Banner, trailer, staff, cast, tags and similar anime; both loaders return empty rather than fail the page.
  const [extras, trending, characters, wikidata] = await Promise.all([loadTitleExtras(anime.id), loadTrending(), loadAniList(anime), loadWikidata(anime)]);
  const discovery = await loadDiscovery(anime, extras);
  const trendingRank = trending.find((t) => t.id === anime.id)?.rank ?? null;
  return (
    <main className="title-page">
      <SeedProvider seed={characters ? withAnnouncedSeasons(seed, anime.id, characters.seasons) : seed}><AnimeDetail animeId={anime.id} builtAt={new Date().toISOString()} extras={extras} discovery={discovery} characters={characters} officialSite={wikidata.officialSite} trendingRank={trendingRank} /></SeedProvider>
    </main>
  );
}
