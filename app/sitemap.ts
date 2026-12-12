import type { MetadataRoute } from 'next';
import { loadSeed } from '../lib/data';
import { SITE_URL } from '../lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seed = await loadSeed();
  return [
    ...['', '/radar', '/horizon', '/news', '/about', '/privacy', '/terms'].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...seed.anime.map((a) => ({ url: `${SITE_URL}/anime/${a.slug}` })),
  ];
}
