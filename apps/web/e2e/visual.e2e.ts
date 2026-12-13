import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { parseDesignSpec } from '@designed/schema';
import { exampleDesignSpec } from '@designed/schema/fixtures';
import { generateProject } from '@designed/codegen';
import { expect, test } from '@playwright/test';

/**
 * Verificación VISUAL end-to-end del export (la petición "comprueba que al
 * exportar se ve lo diseñado"):
 *
 *   1. genera el proyecto real con el codegen,
 *   2. `pnpm install` + `pnpm build` (typecheck + bundle de Vite),
 *   3. lo sirve con `vite preview` y lo abre en el navegador,
 *   4. comprueba portada y página multipágina + capturas en test-results/.
 *
 * Opt-in: EXPORT_VERIFY=1 (tarda ~1 min por el install/build). En CI corre
 * como paso aparte; en los E2E normales queda "skipped".
 */

const PREVIEW_PORT = 4175;

function run(command: string, args: string[], cwd: string): void {
  const result = spawnSync(command, args, {
    cwd,
    shell: process.platform === 'win32',
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} falló (status ${result.status}):\n${result.stdout}\n${result.stderr}`,
    );
  }
}

async function waitForServer(url: string, preview: ReturnType<typeof spawn>): Promise<void> {
  const output: string[] = [];
  preview.stdout?.on('data', (chunk) => output.push(String(chunk)));
  preview.stderr?.on('data', (chunk) => output.push(String(chunk)));
  let exited = false;
  preview.on('exit', (code) => {
    exited = true;
    output.push(`[vite preview salió con código ${code}]`);
  });

  const startedAt = Date.now();
  for (;;) {
    if (exited) throw new Error(`vite preview terminó antes de responder:\n${output.join('')}`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Todavía arrancando.
    }
    if (Date.now() - startedAt > 60_000) {
      throw new Error(`Sin respuesta de ${url}:\n${output.join('')}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

/** Diseño con portada + página /tienda (mismo fixture que los tests de codegen). */
function buildExportSpec() {
  const result = parseDesignSpec({
    ...exampleDesignSpec,
    header: {
      ...exampleDesignSpec.header,
      items: [
        ...(exampleDesignSpec.header?.items ?? []),
        { id: 'nav-tienda', label: 'Tienda', href: '/tienda' },
      ],
    },
    pages: [
      {
        id: 'pagina-tienda',
        name: 'Tienda',
        path: '/tienda',
        sections: [
          {
            id: 'seccion-tienda',
            rows: [
              {
                id: 'fila-tienda',
                columns: [
                  {
                    id: 'columna-tienda',
                    components: [
                      { type: 'heading', id: 'titulo-tienda', text: 'Tienda de prueba' },
                      { type: 'text', id: 'texto-tienda', text: 'Producto estrella.' },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    // Traducciones: activan el conmutador de idioma del export (ES/EN).
    translations: {
      en: { 'hero-titulo': { text: 'Design without limits' } },
    },
  });
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
}

test.describe('export visual', () => {
  // Animaciones al mínimo: las capturas muestran TODAS las secciones.
  test.use({ reducedMotion: 'reduce' });

  test('el export compilado se ve como el diseño (portada y página)', async ({ page }) => {
    test.skip(
      !process.env.EXPORT_VERIFY,
      'Opt-in: EXPORT_VERIFY=1 genera, compila y sirve el export (~1 min).',
    );
    test.setTimeout(300_000);

    const dir = await mkdtemp(join(tmpdir(), 'designed-visual-'));
    let preview: ReturnType<typeof spawn> | undefined;

    try {
      //1. Genera los archivos reales del export.
      const files = await generateProject(buildExportSpec());
      for (const file of files) {
        const target = join(dir, ...file.path.split('/'));
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, file.content, 'utf8');
      }

      //2. Instala y compila (tsc + vite): el export debe ser autónomo.
      run('pnpm', ['install'], dir);
      run('pnpm', ['build'], dir);

      //3. Sirve el build YA construido y comprueba la portada.
      preview = spawn(
        'node',
        [
          'node_modules/vite/bin/vite.js',
          'preview',
          '--port',
          String(PREVIEW_PORT),
          '--strictPort',
        ],
        { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      await waitForServer(`http://localhost:${PREVIEW_PORT}/`, preview);

      await page.goto(`http://localhost:${PREVIEW_PORT}/`);
      await expect(page).toHaveTitle('Nébula Studio');
      await expect(page.getByRole('heading', { name: 'Diseña tu web sin límites' })).toBeVisible();
      // Secciones, FAQ y pie renderizados (el diseño completo).
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.getByText('¿El código es mío?')).toBeVisible();
      await page.screenshot({ path: 'test-results/export-portada.png', fullPage: true });

      // Conmutador de idioma (el diseño tiene traducciones): EN traduce el
      // título y actualiza el <html lang>; ES vuelve al contenido original.
      await expect(page.getByRole('button', { name: 'EN', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'EN', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Design without limits' })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await page.screenshot({ path: 'test-results/export-portada-en.png', fullPage: true });

      await page.getByRole('button', { name: 'ES', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Diseña tu web sin límites' })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');

      //4. Página multipágina con su HTML (title + contenido propios).
      await page.goto(`http://localhost:${PREVIEW_PORT}/tienda/`);
      await expect(page).toHaveTitle('Tienda · Nébula Studio');
      await expect(page.getByRole('heading', { name: 'Tienda de prueba' })).toBeVisible();
      await page.screenshot({ path: 'test-results/export-tienda.png', fullPage: true });
    } finally {
      // Cierra vite preview esperando a que salga (Windows retiene
      // handles y rm fallaría con EBUSY).
      if (preview && preview.exitCode === null) {
        await new Promise<void>((resolve) => {
          const done = (): void => resolve();
          preview!.once('exit', done);
          preview!.kill();
          setTimeout(done, 3000);
        });
      }
      // Reintenta el borrado por si algún handle tarda en liberarse
      // (si Windows lo retiene, el directorio temporal lo limpia el SO).
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        try {
          await rm(dir, { recursive: true, force: true });
          break;
        } catch {
          if (attempt === 5) break;
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }
    }
  });
});
