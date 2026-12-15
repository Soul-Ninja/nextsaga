import type { ReactNode } from 'react';
import { loadSeed } from '../lib/data';
import { SeedProvider } from './SeedProvider';

/** The whole schedule for the pages that browse it. Not in the layout: it is about 500 KB, and title pages bring their own. */
export async function WithSeed({ children }: { children: ReactNode }) {
  return <SeedProvider seed={await loadSeed()}>{children}</SeedProvider>;
}
