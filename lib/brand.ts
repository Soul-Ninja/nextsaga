/**
 * The Nextsaga mark, on a 48-unit grid: two panels swinging open toward you, with a band of light between them.
 * It reads as a book falling open on its ribbon, or a curtain about to part: the moment just before a story
 * continues, whatever the medium. The panels are white and the light is the one red. The header, the favicon and
 * the home-screen icon all draw from these points, so the mark looks the same everywhere.
 */
export const MARK = {
  viewBox: '0 0 48 48',
  panels: ['4,8 20,4 20,40 4,44', '28,4 44,8 44,44 28,40'],
  light: '22,2 26,2 26,46 22,46',
} as const;

export const BRAND_RED = '#ff3b4a';

/** The mark as a standalone SVG document on a black rounded tile, for the favicon and app icons. */
export function markSvg({ size = 48, tile = true }: { size?: number; tile?: boolean } = {}): string {
  const pad = tile ? 'transform="translate(7.2 7.2) scale(0.7)"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${MARK.viewBox}">`
    + (tile ? '<rect width="48" height="48" rx="10" fill="#000"/>' : '')
    + `<g ${pad}>${MARK.panels.map((p) => `<polygon points="${p}" fill="#fff"/>`).join('')}<polygon points="${MARK.light}" fill="${BRAND_RED}"/></g></svg>`;
}
