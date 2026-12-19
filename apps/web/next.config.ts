import type { NextConfig } from 'next';

const isProduction = process.env.NODE_ENV === 'production';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
const isHttps = siteUrl.startsWith('https://');

/**
 * Security headers (OWASP): CSP, clickjacking, sniffing, referrer and
 * permissions. Notes:
 * - La CSP se reparte en DOS capas:
 *   1. Este archivo emite la CSP "estática" compatible con HTML
 *      pre-renderizado (landing, sitemap, /builder/preview): sus scripts
 *      inline del payload RSC exigen `'unsafe-inline'` porque una página
 *      estática no puede llevar nonce.
 *   2. `proxy.ts` emite la CSP **con nonce** para `/builder` (dinámica):
 *      ahí `script-src` es `'nonce-…' 'strict-dynamic'` sin atajos.
 *      El matcher `/(?!builder)` de este archivo evita doble cabecera.
 * - `unsafe-eval` solo en dev (bundlers/HMR), nunca en producción.
 * - HSTS is only emitted for https deployments (never for localhost).
 */
function staticCsp(options?: { allowSelfFrame?: boolean }): string {
  const allowSelfFrame = options?.allowSelfFrame === true;
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // La preview del builder se sirve en un iframe del MISMO origen.
    allowSelfFrame ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    ...(isHttps ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** Cabeceras base (sin CSP) para TODAS las rutas. */
function securityHeaders(): Array<{ key: string; value: string }> {
  const headers: Array<{ key: string; value: string }> = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'X-DNS-Prefetch-Control', value: 'off' },
  ];

  if (isHttps) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains',
    });
  }

  return headers;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No divulgar el framework en las respuestas.
  poweredByHeader: false,
  // Recordatorios de upgrade para agentes: solo avisos de seguridad
  // (nunca actualiza solo; ver `next upgrade --agent`).
  experimental: {
    agentUpgrade: 'security',
  },
  // Los paquetes del monorepo se consumen en TypeScript fuente (sin build previo)
  transpilePackages: [
    '@designed/schema',
    '@designed/tokens',
    '@designed/palettes',
    '@designed/animations',
    '@designed/components',
    '@designed/codegen',
  ],
  async headers() {
    return [
      // Base para todo el sitio (sin CSP: /builder la recibe del proxy).
      { source: '/(.*)', headers: securityHeaders() },
      // CSP estática en todo lo que NO es el editor (las reglas se
      // acumulan por cabecera y la última gana para la misma clave).
      {
        source: '/((?!builder).*)',
        headers: [{ key: 'Content-Security-Policy', value: staticCsp() }],
      },
      // Excepción: la preview del builder se carga en un iframe del mismo
      // origen. Su HTML es estático → CSP estática con frame-ancestors self.
      {
        source: '/builder/preview',
        headers: [
          { key: 'Content-Security-Policy', value: staticCsp({ allowSelfFrame: true }) },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
};

export default nextConfig;
