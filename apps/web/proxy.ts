import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * CSP con nonce para el editor (`/builder`): la parte sensible de la app
 * (sesión de GitHub, gists, subidas) deja de depender de `script-src
 * 'unsafe-inline'`.
 *
 * Cómo funciona (guía de CSP de Next16):
 * - El proxy genera un nonce por petición y lo devuelve en la cabecera
 *   `Content-Security-Policy` + `x-nonce`; Next aplica el nonce a SUS
 *   scripts automáticamente durante el SSR.
 * - `/builder` es **dinámica** (lee `searchParams`), así que siempre tiene
 *   request → puede llevar nonce. `/builder/preview` queda FUERA del
 *   matcher: se pre-renderiza estático y su HTML no llevaría nonce.
 * - Las páginas estáticas (landing, sitemap...) conservan la CSP de
 *   `next.config`: sin render dinámico no hay nonce posible y los scripts
 *   inline del payload RSC exigirían 'unsafe-inline'.
 * - `next.config` también emite su CSP a `/builder`; el navegador exige
 *   TODAS las cabeceras CSP a la vez (intersección), así que la política
 *   con nonce es la que de verdad restringe los scripts.
 *
 * En desarrollo se mantienen `unsafe-eval` (React DevTools) y
 * `unsafe-inline` (scripts inline del cliente de dev con Turbopack);
 * producción queda estricta.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = btoa(crypto.randomUUID());
  const isDev = process.env.NODE_ENV === 'development';
  const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://');

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'` +
      (isDev ? " 'unsafe-eval' 'unsafe-inline'" : ''),
    // React escribe atributos `style={{}}`: los atributos NO admiten nonce,
    // por lo que los estilos inline siguen permitidos (riesgo limitado a CSS).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isHttps ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Solo el documento del editor (el matcher ignora la query ?start=…).
  matcher: '/builder',
};
