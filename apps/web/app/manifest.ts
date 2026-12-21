import type { MetadataRoute } from 'next';

import { siteDescription, siteName } from '../lib/site';

/**
 * Manifest PWA (convención `app/manifest.ts` de Next): hace instalable
 * designed desde el navegador (icono en el escritorio, ventana propia).
 * `start_url` abre directo el editor.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteName} — Constructor visual de webs`,
    short_name: siteName,
    description: siteDescription,
    id: '/',
    start_url: '/builder',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    lang: 'es',
    background_color: '#0B0B10',
    theme_color: '#6C5CE7',
    categories: ['design', 'productivity'],
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
