import { defineConfig, devices } from '@playwright/test';

/**
 * E2E del builder y de las rutas SEO. El servidor de desarrollo de Next se
 * levanta automáticamente; los tests cubren los flujos críticos del MVP:
 * galería → editor → exportar ZIP/JSON → autoguardado.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // Puerto3100: en3000 puede haber otros proyectos del entorno (p. ej.
    // MantiInmobiliaria con `next start`), y reuseExistingServer los reutilizaría.
    baseURL: 'http://localhost:3100',
    trace: 'on-first-retry',
    locale: 'es-ES',
    // El visor de CSS copia al portapapeles: sin este permiso la API rechaza.
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
