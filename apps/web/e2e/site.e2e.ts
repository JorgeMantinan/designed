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
    const validBody = (await valid.json()) as { errors: string[] };
    expect(validBody.errors[0]).toContain('TRANSLATE_API_KEY');
  } else {
    // Con clave configurada el endpoint debe poder hablar con el proveedor.
    expect([200, 502]).toContain(valid.status());
  }
});
