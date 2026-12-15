import { WithSeed } from '../WithSeed';
import type { Metadata } from 'next';
import { Horizon } from './Horizon';

export const metadata: Metadata = { title: 'Horizon · Nextsaga' };

type Props = { searchParams: Promise<{ format?: string | string[]; genre?: string | string[]; season?: string | string[] }> };

// Rendered per request so the filtered list is in the HTML and works without JavaScript.
export default async function HorizonPage({ searchParams }: Props) {
  const { format, genre, season } = await searchParams;
  return (
    <WithSeed>
    <main className="wide">
      <Horizon format={Array.isArray(format) ? format[0] : format} genre={Array.isArray(genre) ? genre[0] : genre} season={Array.isArray(season) ? season[0] : season} builtAt={new Date().toISOString()} />
    </main>
    </WithSeed>
  );
}
