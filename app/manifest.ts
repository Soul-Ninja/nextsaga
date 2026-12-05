import type { MetadataRoute } from 'next';

// Name, colours and icon for "Add to home screen", so the installed app matches the site's black frame and mark.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nextsaga',
    short_name: 'Nextsaga',
    description: 'Upcoming anime broadcasts and releases in your local time.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
