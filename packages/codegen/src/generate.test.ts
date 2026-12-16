import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { parseDesignSpec } from '@designed/schema';
import { exampleDesignSpec } from '@designed/schema/fixtures';
import { describe, expect, it } from 'vitest';

import { generateProject } from './generate';
import { slugify } from './static-files';
import type { ExportedProject } from './index';

const parsed = (() => {
  const result = parseDesignSpec(exampleDesignSpec);
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
})();

const KEY_FILES = [
  'package.json',
  'vite.config.ts',
  'tsconfig.json',
  'index.html',
  '404.html',
  'README.md',
  'PROMPT.md',
  '.github/workflows/deploy.yml',
  'public/manifest.webmanifest',
  'public/icon.svg',
  'public/sw.js',
  'public/sitemap.xml',
  'public/robots.txt',
  '.gitignore',
  '.env.example',
  'pnpm-workspace.yaml',
  'scripts/dev.mjs',
  'server/package.json',
  'server/src/index.js',
  'server/src/config/env.js',
  'server/src/routers/index.js',
  'server/src/routers/contact.js',
  'server/src/controllers/contactController.js',
  'server/src/services/contactService.js',
  'server/src/repositories/contactRepository.js',
  'server/src/utils/errors.js',
  'src/main.tsx',
  'src/App.tsx',
  'src/components/LangSwitcher.tsx',
  'src/design.ts',
  'src/vite-env.d.ts',
  'src/styles/tokens.ts',
  'src/styles/tokens.scss',
  'src/styles/motion.scss',
  'src/styles/global.scss',
  'src/types/spec.ts',
  'src/hooks/motion.ts',
  'src/hooks/animations.ts',
  'src/components/DesignRenderer.tsx',
  'src/components/renderer.tsx',
  'src/components/cx.ts',
  'src/components/icons.tsx',
  'src/components/background-style.ts',
  'src/components/primitives/Button.tsx',
  'src/components/primitives/Button.module.scss',
  'src/components/primitives/ContactForm.tsx',
  'src/components/primitives/Countdown.tsx',
  'src/components/cards/PricingCard.tsx',
  'src/components/sections/Section.tsx',
  'src/components/header/Header.tsx',
  'src/components/footer/Footer.tsx',
  'src/components/carousel/Carousel.tsx',
  'src/components/backgrounds/InteractiveBackground.tsx',
  'src/components/backgrounds/backgrounds.module.scss',
];

function contentOf(files: ExportedProject, path: string): string {
  const file = files.find((candidate) => candidate.path === path);
  expect(file, `Falta el archivo ${path}`).toBeDefined();
  return file!.content as string;
}

describe('generateProject', () => {
  it('genera los archivos clave del proyecto', async () => {
    const files = await generateProject(parsed);
    const paths = new Set(files.map((file) => file.path));

    for (const expected of KEY_FILES) {
      expect(paths.has(expected), `Falta ${expected}`).toBe(true);
    }
    expect(files.length).toBeGreaterThan(60);
  });

  it('emite rutas únicas y ordenadas', async () => {
    const files = await generateProject(parsed);
    const paths = files.map((file) => file.path);

    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual([...paths].sort((a, b) => a.localeCompare(b)));
  });

  it('el package.json usa el slug del diseño y scripts reales', async () => {
    const files = await generateProject(parsed);
    const pkg = JSON.parse(contentOf(files, 'package.json')) as {
      name: string;
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
    };

    expect(slugify('Nébula Studio')).toBe('nebula-studio');
    expect(pkg.name).toBe('nebula-studio');
    expect(pkg.scripts.dev).toBe('vite');
    expect(pkg.scripts.build).toContain('tsc --noEmit');
    expect(pkg.dependencies.react).toBeDefined();
  });

  it('CERO imports de @designed en el código emitido (proyecto autónomo)', async () => {
    const files = await generateProject(parsed);
    const offenders = files
      .filter((file) => /\.(ts|tsx|scss|js|mjs)$/.test(file.path))
      .filter((file) => file.content.includes('@designed/'));

    expect(offenders.map((file) => file.path)).toEqual([]);
  });

  it('sin directivas de editor (use client) en el proyecto Vite', async () => {
    const files = await generateProject(parsed);
    const offenders = files.filter(
      (file) => file.path.endsWith('.tsx') && file.content.includes("'use client'"),
    );

    expect(offenders.map((file) => file.path)).toEqual([]);
  });

  it('design.ts contiene el spec completo con su versión', async () => {
    const files = await generateProject(parsed);
    const design = contentOf(files, 'src/design.ts');

    expect(design).toContain("import type { DesignSpec } from './types/spec'");
    expect(design).toContain('"version": 1');
    expect(design).toContain('Diseña tu web sin límites');
    expect(design).toContain('"layout": "angled"');
  });

  it('los tokens van horneados en SCSS y en TS', async () => {
    const files = await generateProject(parsed);

    const scss = contentOf(files, 'src/styles/tokens.scss');
    expect(scss).toContain(':root {');
    expect(scss).toContain('$color_primary:');
    expect(scss).toContain('--color-primary: #{$color_primary}');

    const tokens = contentOf(files, 'src/styles/tokens.ts');
    expect(tokens).toContain('export const designTokens');
    expect(tokens).toContain('export function flattenTokens');
    expect(tokens).toContain('"color-primary"');
  });

  it('reescribe los imports a rutas relativas correctas', async () => {
    const files = await generateProject(parsed);

    expect(contentOf(files, 'src/components/DesignRenderer.tsx')).toContain(
      "from '../styles/tokens'",
    );
    expect(contentOf(files, 'src/components/sections/Section.tsx')).toContain(
      "from '../../hooks/animations'",
    );
    expect(contentOf(files, 'src/components/primitives/Button.tsx')).toContain(
      "from '../../types/spec'",
    );
    expect(contentOf(files, 'src/hooks/motion.ts')).toContain("from '../types/spec'");
  });

  it('es determinista: dos generaciones idénticas', async () => {
    const [first, second] = await Promise.all([generateProject(parsed), generateProject(parsed)]);

    expect(first).toEqual(second);
  });
});

// ── Multi-página ─────────────────────────────────────────────────────────────

/** Mismo diseño + una página extra enlazada desde el menú (ids propios). */
const parsedMultiPage = (() => {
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
                    components: [{ type: 'heading', id: 'titulo-tienda', text: 'Tienda' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
})();

describe('multi-página (codegen)', () => {
  it('App elige la página según la ruta inyectada por su HTML', async () => {
    const files = await generateProject(parsedMultiPage);
    const app = contentOf(files, 'src/App.tsx');

    expect(app).toContain('ROUTES');
    expect(app).toContain("'/tienda': 'pagina-tienda'");
    expect(app).toContain('pageId={ROUTES[currentRoute()]}');
    expect(app).toContain('__DSG_ROUTE__');
    // Sin router de hash: la navegación entre páginas son cargas con su HTML.
    expect(app).not.toContain('hashchange');
  });

  it('cada página exporta su HTML con title, description y canonical', async () => {
    const files = await generateProject(parsedMultiPage);
    const htmlFiles = files.filter((file) => file.path.endsWith('index.html'));

    // Portada + una por página extra.
    expect(htmlFiles).toHaveLength(2);

    const home = contentOf(files, 'index.html');
    expect(home).toContain('<title>Nébula Studio</title>');
    expect(home).toContain('rel="canonical" href="https://TU-DOMINIO.com/"');
    expect(home).not.toContain('__DSG_ROUTE__');

    const tienda = contentOf(files, 'tienda/index.html');
    expect(tienda).toContain('<title>Tienda · Nébula Studio</title>');
    expect(tienda).toContain('rel="canonical" href="https://TU-DOMINIO.com/tienda/"');
    expect(tienda).toContain('window.__DSG_ROUTE__ = "/tienda"');
    expect(tienda).toContain('meta name="description"');
  });

  it('genera sitemap.xml y robots.txt con las rutas reales', async () => {
    const files = await generateProject(parsedMultiPage);
    const sitemap = contentOf(files, 'public/sitemap.xml');

    expect(sitemap).toContain('<loc>https://TU-DOMINIO.com/</loc>');
    expect(sitemap).toContain('<loc>https://TU-DOMINIO.com/tienda/</loc>');
    expect(contentOf(files, 'public/robots.txt')).toContain('/sitemap.xml');
  });

  it('design.ts conserva los href como rutas absolutas (sin reescribir)', async () => {
    const design = contentOf(await generateProject(parsedMultiPage), 'src/design.ts');

    expect(design).toContain('"pages"');
    expect(design).toContain('"path": "/tienda"');
    expect(design).toContain('"href": "/tienda"');
    // Nada de rutas convertidas a hash.
    expect(design).not.toContain('"#/tienda"');
  });

  it('vite convierte cada página en una entrada de build', async () => {
    const vite = contentOf(await generateProject(parsedMultiPage), 'vite.config.ts');

    expect(vite).toContain('rollupOptions');
    expect(vite).toContain("main: 'index.html'");
    expect(vite).toContain("'page-0': 'tienda/index.html'");
  });

  it('sin páginas se mantiene el App simple y un solo HTML', async () => {
    const files = await generateProject(parsed);
    const app = contentOf(files, 'src/App.tsx');

    expect(app).not.toContain('ROUTES');
    expect(app).toContain('<DesignRenderer spec={design} />');
    expect(files.filter((file) => file.path.endsWith('index.html'))).toHaveLength(1);
    expect(contentOf(files, 'vite.config.ts')).not.toContain('rollupOptions');
  });
});

// ── Workspace: backend por capas + PROMPT.md para la IA ─────────────────────

describe('workspace (backend + PROMPT.md)', () => {
  it('la raíz declara workspaces y los scripts dev:all / start', async () => {
    const pkg = JSON.parse(contentOf(await generateProject(parsed), 'package.json')) as {
      workspaces?: string[];
      scripts: Record<string, string>;
    };

    expect(pkg.workspaces).toEqual(['server']);
    expect(pkg.scripts['dev:all']).toBe('node scripts/dev.mjs');
    expect(pkg.scripts['dev:api']).toBe('node --watch server/src/index.js');
    expect(pkg.scripts.start).toBe('node server/src/index.js');
  });

  it('el backend está montado por capas con una única dependencia', async () => {
    const files = await generateProject(parsed);
    const server = JSON.parse(contentOf(files, 'server/package.json')) as {
      type: string;
      dependencies: Record<string, string>;
    };
    expect(server.type).toBe('module');
    expect(Object.keys(server.dependencies)).toEqual(['express']);

    const router = contentOf(files, 'server/src/routers/index.js');
    expect(router).toContain("apiRouter.use('/health'");
    expect(router).toContain("apiRouter.use('/contact'");

    const service = contentOf(files, 'server/src/services/contactService.js');
    expect(service).toContain('contactRepository.save');
    expect(service).toContain('ValidationError');

    const repository = contentOf(files, 'server/src/repositories/contactRepository.js');
    expect(repository).toContain('findAll');
  });

  it('el scaffold endurecido incluye rate-limit, auth y endpoint protegido', async () => {
    const files = await generateProject(parsed);

    expect(contentOf(files, 'server/src/routers/contact.js')).toContain('rateLimit(');
    expect(contentOf(files, 'server/src/middleware/rateLimit.js')).toContain('429');
    expect(contentOf(files, 'server/src/middleware/auth.js')).toContain('Bearer');
    expect(contentOf(files, 'server/src/routers/private.js')).toContain('requireApiKey');
    expect(contentOf(files, '.env.example')).toContain('API_KEY=');
    // El endpoint de ejemplo está montado en /api.
    expect(contentOf(files, 'server/src/routers/index.js')).toContain("'/private'");
  });

  it('el scaffold del backend endurece cabeceras y oculta el framework', async () => {
    const files = await generateProject(parsed);
    const server = contentOf(files, 'server/src/index.js');

    expect(server).toContain("app.disable('x-powered-by')");
    expect(server).toContain("'X-Content-Type-Options': 'nosniff'");
    expect(server).toContain("'X-Frame-Options': 'DENY'");
    expect(server).toContain("'Referrer-Policy'");
    // Body acotado, errores sin stack traces y404 para rutas inexistentes.
    expect(server).toContain("limit: '1mb'");
    expect(server).toContain('nunca stack traces al cliente');
    expect(server).toContain("import fs from 'node:fs'");
    expect(server).toContain("'404.html'");
  });

  it('PROMPT.md incluye la guía para elegir base de datos', async () => {
    const prompt = contentOf(await generateProject(parsed), 'PROMPT.md');

    expect(prompt).toContain('elige tu base de datos');
    expect(prompt).toContain('SQLite');
    expect(prompt).toContain('PostgreSQL');
    expect(prompt).toContain('/api/private');
    expect(prompt).toContain('rate-limit');
  });

  it('el export es PWA: manifest, icono, service worker y tags', async () => {
    const files = await generateProject(parsed);

    const manifest = JSON.parse(contentOf(files, 'public/manifest.webmanifest')) as {
      name: string;
      theme_color: string;
      start_url: string;
      scope: string;
      icons: Array<{ src: string }>;
    };
    expect(manifest.name).toBe('Nébula Studio');
    // theme_color = primario de la paleta del diseño.
    expect(manifest.theme_color).toBe(parsed.theme.palette.primary);
    // Rutas relativas al manifest: válidas en la raíz y en /mi-repo/ (Pages).
    expect(manifest.icons[0]?.src).toBe('icon.svg');
    expect(manifest.start_url).toBe('.');
    expect(manifest.scope).toBe('.');

    const html = contentOf(files, 'index.html');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('name="theme-color"');

    const main = contentOf(files, 'src/main.tsx');
    expect(main).toContain('serviceWorker.register');
    // Solo en build de producción (import.meta.env.PROD de Vite).
    expect(main).toContain('import.meta.env.PROD');
    // El SW se registra bajo BASE_URL (subrutas como GitHub Pages).
    expect(main).toContain('import.meta.env.BASE_URL');

    const sw = contentOf(files, 'public/sw.js');
    expect(sw).toContain("'navigate'");
    expect(sw).toContain('caches.match');
  });

  it('con traducciones el App lleva el conmutador de idioma (y sin ellas, no)', async () => {
    const translated: typeof parsedMultiPage = {
      ...parsedMultiPage,
      translations: { en: { 'hero-titulo': { text: 'Design without limits' } } },
    };

    const app = contentOf(await generateProject(translated), 'src/App.tsx');
    expect(app).toContain('LangSwitcher');
    expect(app).toContain('document.documentElement.lang');
    expect(app).toContain('const LANGS = ["es","en"]');
    expect(app).toContain('pageId={ROUTES[currentRoute()]}');

    // Sin traducciones la app se queda en su forma mínima (sin react hooks).
    const plain = contentOf(await generateProject(parsedMultiPage), 'src/App.tsx');
    expect(plain).not.toContain('LangSwitcher');
    expect(plain).not.toContain('useState');
    expect(plain).toContain('<DesignRenderer spec={design} pageId=');
  });

  it('genera una404 personalizada con la paleta del diseño', async () => {
    const files = await generateProject(parsed);
    const notFound = contentOf(files, '404.html');

    expect(notFound).toContain('Página no encontrada');
    expect(notFound).toContain('Volver al inicio');
    expect(notFound).toContain('noindex');
    // Estilos con los tokens reales del diseño (fondo y primario).
    expect(notFound).toContain(parsed.theme.palette.background);
    expect(notFound).toContain(parsed.theme.palette.primary);
  });

  it('el modo estático omite el backend y su documentación', async () => {
    const files = await generateProject(parsed, { static: true });
    const paths = new Set(files.map((file) => file.path));

    // Sin scaffold de backend ni ficheros de workspace.
    expect(paths.has('server/src/index.js')).toBe(false);
    expect(paths.has('PROMPT.md')).toBe(false);
    expect(paths.has('.env.example')).toBe(false);
    expect(paths.has('scripts/dev.mjs')).toBe(false);
    expect(paths.has('pnpm-workspace.yaml')).toBe(false);

    // El frontend sigue completo (y con el despliegue en Pages).
    expect(paths.has('src/App.tsx')).toBe(true);
    expect(paths.has('index.html')).toBe(true);
    expect(paths.has('.github/workflows/deploy.yml')).toBe(true);

    // package.json sin workspaces ni scripts de backend.
    const pkg = JSON.parse(contentOf(files, 'package.json')) as {
      scripts: Record<string, string>;
      workspaces?: string[];
    };
    expect(pkg.workspaces).toBeUndefined();
    expect(pkg.scripts['dev:all']).toBeUndefined();
    expect(pkg.scripts.start).toBeUndefined();
    expect(pkg.scripts.build).toBe('tsc --noEmit && vite build');
    expect(pkg.scripts.preview).toBe('vite preview');

    // vite sin proxy y README sin secciones de backend.
    expect(contentOf(files, 'vite.config.ts')).not.toContain('proxy');
    const readme = contentOf(files, 'README.md');
    expect(readme).not.toContain('PROMPT.md');
    expect(readme).not.toContain('server/');
    expect(readme).toContain('pnpm preview');
  });

  it('el export se puede publicar en GitHub Pages (subrutas)', async () => {
    const files = await generateProject(parsedMultiPage);

    // vite.config permite cambiar la base con VITE_BASE (sin él: raíz).
    const vite = contentOf(files, 'vite.config.ts');
    expect(vite).toContain('base: process.env.VITE_BASE');
    expect(vite).toContain('declare const process');

    // Workflow que compila con la base del repo y publica dist/ en Pages.
    const workflow = contentOf(files, '.github/workflows/deploy.yml');
    expect(workflow).toContain('actions/deploy-pages@v5');
    expect(workflow).toContain('VITE_BASE=');
    expect(workflow).toContain('path: dist');

    // El service worker resuelve la portada desde su scope (raíz o /repo/).
    expect(contentOf(files, 'public/sw.js')).toContain('self.registration.scope');

    // El README documenta los pasos de publicación.
    expect(contentOf(files, 'README.md')).toContain('GitHub Pages');
  });

  it('PROMPT.md trae arquitectura, endpoints, páginas y el prompt listo', async () => {
    const prompt = contentOf(await generateProject(parsed), 'PROMPT.md');

    expect(prompt).toContain('routers → controllers → services → repositories');
    expect(prompt).toContain('POST /api/contact');
    expect(prompt).toContain('/api/health');
    expect(prompt).toContain('MI NEGOCIO:');
    expect(prompt).toContain('pnpm dev:all');
    expect(prompt).toContain('Seguridad');
    expect(prompt).toContain('| `/` | Portada |');
  });

  it('el export multipágina lista sus páginas en PROMPT.md', async () => {
    const prompt = contentOf(await generateProject(parsedMultiPage), 'PROMPT.md');

    expect(prompt).toContain('| `/tienda` | Tienda |');
    // Cada página se sirve en su ruta con sus meta propios.
    expect(prompt).toContain('El frontend sirve cada página en su ruta');
  });

  it('vite hace proxy de /api al backend en desarrollo', async () => {
    const vite = contentOf(await generateProject(parsed), 'vite.config.ts');

    expect(vite).toContain("'/api': 'http://localhost:3001'");
  });
});

// ── Verificación end-to-end (local, opt-in) ─────────────────────────────────
// Ejecutar con: VERIFY_EXPORT=1 pnpm --filter @designed/codegen test
// Genera el proyecto en un temporal y comprueba `pnpm install && pnpm build`.

const verify = Boolean(process.env.VERIFY_EXPORT);

it.runIf(verify)(
  'el proyecto generado instala y compila de verdad',
  { timeout: 600_000 },
  async () => {
    const files = await generateProject(parsed);
    const dir = await mkdtemp(join(tmpdir(), 'designed-export-'));

    for (const file of files) {
      const target = join(dir, ...file.path.split('/'));
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, file.content, 'utf8');
    }

    const install = spawnSync('pnpm', ['install'], { cwd: dir, shell: true, encoding: 'utf8' });
    expect(install.status, `pnpm install falló:\n${install.stdout}\n${install.stderr}`).toBe(0);

    const build = spawnSync('pnpm', ['run', 'build'], { cwd: dir, shell: true, encoding: 'utf8' });
    expect(build.status, `pnpm build falló:\n${build.stdout}\n${build.stderr}`).toBe(0);
  },
);

describe('slugify', () => {
  it('normaliza acentos y espacios', () => {
    expect(slugify('¡Mi Web Increíble!')).toBe('mi-web-increible');
    expect(slugify('   ')).toBe('mi-web');
    expect(slugify('123abc')).toBe('123abc');
  });
});
