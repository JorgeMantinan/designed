import { rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';

test('landing: SEO semántico, CTA al editor y JSON-LD', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Diseña tu web como en WordPress',
  );
  await expect(page.getByRole('link', { name: 'Abrir el editor' })).toBeVisible();
  await expect(page).toHaveTitle(/designed/);

  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(jsonLd).toContain('SoftwareApplication');
  expect(jsonLd).toContain('DesignApplication');
});

test('landing: tipos de sitio con páginas ya montadas', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Crea tu web por tipo de negocio' }),
  ).toBeVisible();

  const starters = ['Tienda online', 'Negocio físico', 'Página de famoso', 'Viajes y destinos'];
  for (const label of starters) {
    const link = page.getByRole('link', { name: new RegExp(label) });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', /^\/builder\?start=/);
  }

  // El catálogo de tipos es amplio (6+).
  expect(await page.locator('a[href*="/builder?start="]').count()).toBeGreaterThanOrEqual(6);
});

test('rutas SEO y LLMO: robots, sitemap, llms.txt', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toContain('User-Agent');
  expect(robotsText).toContain('GPTBot');
  expect(robotsText).toContain('/sitemap.xml');

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain('/builder');
  expect(sitemapText).toContain('llms.txt');

  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  const llmsText = await llms.text();
  expect(llmsText).toContain('Constructor visual de webs');
  expect(llmsText).toContain('pnpm dev');
  expect(llmsText).toContain('Sin funciones de IA');

  const llmsFull = await request.get('/llms-full.txt');
  expect(llmsFull.status()).toBe(200);
  expect(await llmsFull.text()).toContain('DesignSpec');
});

test('OpenGraph: la imagen dinámica responde PNG', async ({ request }) => {
  const response = await request.get('/opengraph-image');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image');
});

test('seguridad: cabeceras HTTP duras y sin framework expuesto', async ({ request }) => {
  const response = await request.get('/');
  const headers = response.headers();

  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['x-powered-by']).toBeUndefined();

  // El editor (/builder) lleva la CSP CON NONCE del proxy: scripts con
  // nonce + strict-dynamic (sin 'unsafe-inline' en script-src).
  const builder = await request.get('/builder');
  const builderCsp = builder.headers()['content-security-policy'] ?? '';
  expect(builderCsp).toContain('strict-dynamic');
  expect(builderCsp).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
  expect(builderCsp).toContain("frame-ancestors 'none'");
});

test('PWA: manifest instalable, icono y service worker', async ({ page, request }) => {
  // Manifest servido por la convención app/manifest.ts.
  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  const manifest = (await manifestResponse.json()) as {
    name?: string;
    display?: string;
    start_url?: string;
    icons?: Array<{ src?: string }>;
  };
  expect(manifest.name).toContain('designed');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/builder');
  expect(manifest.icons?.[0]?.src).toBe('/icon.svg');

  // Icono real y la landing enlaza el manifest.
  const icon = await request.get('/icon.svg');
  expect(icon.ok()).toBe(true);
  expect(icon.headers()['content-type']).toContain('image/svg+xml');
  const landing = await request.get('/');
  expect(await landing.text()).toContain('rel="manifest"');

  // El service worker existe y la página queda bajo su control.
  const swResponse = await request.get('/sw.js');
  expect(swResponse.ok()).toBe(true);
  expect(await swResponse.text()).toContain('navigate');

  await page.goto('/');
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration())?.scope ?? '',
  );
  expect(scope).toBe(`${new URL(page.url()).origin}/`);
});

test('export: valida tamaño y devuelve errores estructurados', async ({ request }) => {
  const tooBig = await request.post('/api/export', {
    headers: { 'Content-Type': 'application/json' },
    data: JSON.stringify({ junk: 'x'.repeat(3 * 1024 * 1024) }),
  });
  expect(tooBig.status()).toBe(413);

  const invalid = await request.post('/api/export', {
    headers: { 'Content-Type': 'application/json' },
    data: JSON.stringify({ version: 1 }),
  });
  expect(invalid.status()).toBe(422);
  const body = (await invalid.json()) as { errors: string[] };
  expect(Array.isArray(body.errors)).toBe(true);
  expect(body.errors.length).toBeGreaterThan(0);
});

test('api/translate: valida la entrada y responde503 sin clave', async ({ request }) => {
  // La validación va ANTES de la configuración: cuerpo inválido →400.
  const invalid = await request.post('/api/translate', {
    data: { source: 'es', target: 'en' },
  });
  expect(invalid.status()).toBe(400);
  const invalidBody = (await invalid.json()) as { errors: string[] };
  expect(invalidBody.errors[0]).toContain('texts');

  // Forma válida: si el entorno no tiene TRANSLATE_API_KEY →503 con guía.
  const valid = await request.post('/api/translate', {
    data: { source: 'es', target: 'en', texts: [{ key: 'saludo', text: 'Hola' }] },
  });
  if (valid.status() === 503) {
    const validBody = (await valid.json()) as { errors: string[]; hint?: string };
    // Al usuario, mensaje amable; el detalle técnico va en `hint`.
    expect(validBody.errors[0]).toContain('no está disponible');
    expect(validBody.hint).toContain('TRANSLATE_API_KEY');
  } else {
    // Con clave configurada el endpoint debe poder hablar con el proveedor.
    expect([200, 502]).toContain(valid.status());
  }
});

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('api/upload: valida tipo, firma y guarda la imagen', async ({ request }) => {
  // Sin archivo →400.
  const empty = await request.post('/api/upload', { multipart: {} });
  expect(empty.status()).toBe(400);

  // Tipo fuera de la lista blanca →415 (el SVG se rechaza a propósito).
  const text = await request.post('/api/upload', {
    multipart: { file: { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') } },
  });
  expect(text.status()).toBe(415);

  // Firma mágica: texto con MIME de imagen →415.
  const fake = await request.post('/api/upload', {
    multipart: {
      file: { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('no soy un png') },
    },
  });
  expect(fake.status()).toBe(415);

  // PNG válido →200 + URL pública que el servidor sirve.
  const ok = await request.post('/api/upload', {
    multipart: { file: { name: 'prueba.png', mimeType: 'image/png', buffer: PNG_1X1 } },
  });
  expect(ok.status()).toBe(200);
  const body = (await ok.json()) as { url: string };
  expect(body.url).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);

  const served = await request.get(body.url);
  expect(served.status()).toBe(200);
  expect(served.headers()['content-type']).toContain('image/png');

  // Limpieza: no dejar ficheros de prueba en el repo.
  await rm(path.join(process.cwd(), 'public', body.url), { force: true });
});

test('auth GitHub: sin sesión las APIs responden401 y el botón guía', async ({ page, request }) => {
  // Estado: sin sesión (y en CI tampoco está configurado el OAuth).
  const status = await request.get('/api/auth/status');
  expect(status.status()).toBe(200);
  const body = (await status.json()) as { user: unknown; configured: boolean };
  expect(body.user).toBeNull();
  expect(typeof body.configured).toBe('boolean');

  // Las APIs de diseños exigen sesión (nada de listar/leer sin cookie).
  expect((await request.get('/api/designs')).status()).toBe(401);
  expect((await request.get('/api/designs/abc123')).status()).toBe(401);

  // Sin configurar, el login explica que la función no está disponible
  // (503 con mensaje amable; el detalle técnico va en `hint`).
  if (!body.configured) {
    const login = await request.get('/api/auth/login');
    expect(login.status()).toBe(503);
    const data = (await login.json()) as { errors: string[]; hint?: string };
    expect(data.errors[0]).toContain('no está disponible');
    expect(data.hint).toContain('GITHUB_CLIENT_ID');
  }

  // El TopBar (y su botón de GitHub) aparece con un diseño cargado.
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await expect(page.getByRole('button', { name: /GitHub/ })).toBeVisible();
});
