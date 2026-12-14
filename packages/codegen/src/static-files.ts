import type { DesignSpec } from '@designed/schema';
import { flattenTokens, toScssVariables } from '@designed/tokens';

import { TYPES_SPEC } from './types-spec';
import type { ExportedFile } from './index';

/** Kebab/ascii slug for package and file names. */
export function slugify(name: string): string {
  const combiningDiacritics = new RegExp('[\\u0300-\\u036f]', 'g');
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(combiningDiacritics, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mi-web'
  );
}

function packageJson(spec: DesignSpec, isStatic = false): string {
  const slug = slugify(spec.meta.name);
  return `${JSON.stringify(
    {
      name: slug,
      version: '0.1.0',
      private: true,
      type: 'module',
      // Workspace: raíz (frontend) + server (backend por capas).
      ...(isStatic ? {} : { workspaces: ['server'] }),
      scripts: {
        dev: 'vite',
        ...(isStatic
          ? {}
          : {
              'dev:api': 'node --watch server/src/index.js',
              'dev:all': 'node scripts/dev.mjs',
            }),
        build: 'tsc --noEmit && vite build',
        preview: 'vite preview',
        ...(isStatic ? {} : { start: 'node server/src/index.js' }),
      },
      dependencies: {
        react: '^19.3.1',
        'react-dom': '^19.3.1',
      },
      devDependencies: {
        '@types/react': '^19',
        '@types/react-dom': '^19',
        '@vitejs/plugin-react': '^6.1.2',
        sass: '^1',
        typescript: '^6.0.3',
        vite: '^8.3.5',
      },
      engines: {
        node: '>=22',
      },
    },
    null,
    2,
  )}\n`;
}

const TSCONFIG = `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true
  },
  "include": ["src", "vite.config.ts"]
}
`;

const VITE_ENV = `/// <reference types="vite/client" />
`;

const GITIGNORE = `node_modules/
dist/
*.local
.DS_Store
`;

const PNPM_WORKSPACE = `# Workspace: frontend (raíz) + backend (server/).
packages:
  - 'server'

# Aprobación de scripts de build de dependencias (pnpm 11 los bloquea
# por defecto). Revisa cada entrada antes de ampliarla.
allowBuilds:
  "@parcel/watcher": true
  esbuild: true
`;

const MAIN_TSX = `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import './styles/tokens.scss';
import './styles/global.scss';
import './styles/motion.scss';

const container = document.getElementById('root');
if (!container) throw new Error('No se encontró el elemento #root');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA: solo en build de producción (evita cachés molestas en desarrollo).
// BASE_URL contempla subrutas (p. ej. GitHub Pages: /mi-repo/).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => undefined);
  });
}
`;

/** Icono SVG generado (para instalador/atajo: añade PNGs en producción). */
function iconSvg(spec: DesignSpec): string {
  const initial =
    spec.meta.name
      .replace(/[<>&"]/g, '')
      .trim()
      .charAt(0)
      .toUpperCase() || 'W';
  const { primary, accent } = spec.theme.palette;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${initial}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${primary}" />
      <stop offset="1" stop-color="${accent}" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#g)" />
  <text x="256" y="336" font-family="system-ui, sans-serif" font-size="260" font-weight="800" fill="#ffffff" text-anchor="middle">${initial}</text>
</svg>
`;
}

/** Manifest PWA con los colores de la paleta del diseño. */
function webManifest(spec: DesignSpec): string {
  return `${JSON.stringify(
    {
      name: spec.meta.name,
      short_name: spec.meta.name.slice(0, 30),
      description: spec.meta.description ?? spec.meta.name,
      // Relativos al manifest: funcionan en la raíz y en subrutas
      // (GitHub Pages publica en /mi-repo/).
      start_url: '.',
      scope: '.',
      display: 'standalone',
      background_color: spec.theme.palette.background,
      theme_color: spec.theme.palette.primary,
      lang: spec.meta.lang ?? 'es',
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    null,
    2,
  )}\n`;
}

/**
 * Service worker mínimo y seguro: navegaciones en red (con fallback a la
 * portada offline) y assets en caché — Vite firma los ficheros con hash, así
 * que un redeploy siempre trae URLs nuevas y nada queda obsoleto.
 */
const SERVICE_WORKER = `const CACHE = 'designed-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegaciones: red primero, con la portada como fallback sin conexión.
  // La portada se resuelve desde el scope del SW (raíz o subruta /mi-repo/).
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(self.registration.scope)));
    return;
  }

  // Assets: caché primero (los nombres llevan hash, no se quedan obsoletos).
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    }),
  );
});
`;

/** Idiomas disponibles en el diseño: el base + los traducidos, sin duplicados. */
function designLangs(spec: DesignSpec): string[] {
  const base = spec.meta.baseLang ?? spec.meta.lang ?? 'es';
  return [...new Set([base, ...Object.keys(spec.translations ?? {})])];
}

function appTsx(spec: DesignSpec): string {
  const langs = designLangs(spec);

  // Con traducciones la app gana un conmutador de idioma en caliente; sin
  // ellas se emite la versión mínima de siempre (sin imports de react).
  if (langs.length > 1) {
    return appTsxI18n(spec, langs);
  }

  // Single-page export: no router needed (keeps the generated app minimal).
  if (spec.pages.length === 0) {
    return `import { DesignRenderer } from './components/DesignRenderer';
import { design } from './design';

export default function App() {
  return <DesignRenderer spec={design} />;
}
`;
  }

  const routes = ['/', ...spec.pages.map((page) => page.path)]
    .map((path) => {
      const pageId = spec.pages.find((page) => page.path === path)?.id;
      return `  '${path}': ${pageId === undefined ? 'undefined' : `'${pageId}'`},`;
    })
    .join('\n');

  // Cada página tiene SU HTML (tienda/index.html) con title/description y un
  // window.__DSG_ROUTE__ inyectado: aquí solo se elige qué página renderizar.
  // La navegación entre páginas son cargas completas (con sus meta propios).
  return `import { DesignRenderer } from './components/DesignRenderer';
import { design } from './design';

const ROUTES: Record<string, string | undefined> = {
${routes}
};

/** Ruta actual: la inyecta el HTML de cada página (window.__DSG_ROUTE__). */
function currentRoute(): string {
  const injected = (window as Window & { __DSG_ROUTE__?: string }).__DSG_ROUTE__;
  return injected ?? '/';
}

export default function App() {
  return <DesignRenderer spec={design} pageId={ROUTES[currentRoute()]} />;
}
`;
}

/**
 * App con conmutador de idioma (solo cuando hay traducciones): cambia
 * `meta.lang` y el renderer deriva la vista con la tabla correspondiente;
 * el `<html lang>` sigue el idioma activo.
 */
function appTsxI18n(spec: DesignSpec, langs: string[]): string {
  const langConst = `/** Idiomas del sitio: el original y los traducidos. */\nconst LANGS = ${JSON.stringify(langs)} as const;\n`;
  const hooks = `
  const [lang, setLang] = useState<'es' | 'en'>(design.meta.lang ?? 'es');

  // El <html lang> sigue al conmutador (SEO y lectores de pantalla).
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Cambiar de idioma solo sustituye meta.lang: el renderer aplica la
  // tabla de traducciones correspondiente (la estructura no cambia).
  const spec = useMemo(
    () => (lang === design.meta.lang ? design : { ...design, meta: { ...design.meta, lang } }),
    [lang],
  );
`;
  const switcher = `      <LangSwitcher
        langs={LANGS}
        value={lang}
        onChange={(next) => setLang(next as 'es' | 'en')}
      />
`;
  const header = `import { useEffect, useMemo, useState } from 'react';

import { DesignRenderer } from './components/DesignRenderer';
import { LangSwitcher } from './components/LangSwitcher';
import { design } from './design';

${langConst}
`;

  if (spec.pages.length === 0) {
    return `${header}
export default function App() {${hooks}
  return (
    <>
      <DesignRenderer spec={spec} />
${switcher}    </>
  );
}
`;
  }

  const routes = ['/', ...spec.pages.map((page) => page.path)]
    .map((path) => {
      const pageId = spec.pages.find((page) => page.path === path)?.id;
      return `  '${path}': ${pageId === undefined ? 'undefined' : `'${pageId}'`},`;
    })
    .join('\n');

  return `${header}
const ROUTES: Record<string, string | undefined> = {
${routes}
};

/** Ruta actual: la inyecta el HTML de cada página (window.__DSG_ROUTE__). */
function currentRoute(): string {
  const injected = (window as Window & { __DSG_ROUTE__?: string }).__DSG_ROUTE__;
  return injected ?? '/';
}

export default function App() {${hooks}
  return (
    <>
      <DesignRenderer spec={spec} pageId={ROUTES[currentRoute()]} />
${switcher}    </>
  );
}
`;
}

function designTs(spec: DesignSpec): string {
  return `import type { DesignSpec } from './types/spec';

// Tu diseño, exportado desde designed. Todo el contenido vive aquí:
// textos, imágenes, colores y estructura de secciones.
export const design: DesignSpec = ${JSON.stringify(spec, null, 2)};
`;
}

/** Baked CSS variables: the flat token map + a flattenTokens-compatible shim. */
function tokensTs(spec: DesignSpec): string {
  return `// Tokens de diseño (generados por designed).
// Valores congelados en el momento de exportar; edítalos aquí o en tokens.scss.

export const designTokens: Record<string, string> = ${JSON.stringify(flattenTokens(spec.theme), null, 2)};

/** Compatible con la API del editor: los tokens ya vienen horneados. */
export function flattenTokens(_theme: unknown): Record<string, string> {
  return designTokens;
}
`;
}

/** Aggregate entry so component sources keep a single import specifier. */
function hooksAnimationsTs(): string {
  return `// Motor de animación (generado por designed).
export { useMotion, motionClassName, motionStyle, hoverAttribute, useMotionRef } from './motion';
export type { MotionValues } from './motion';
export { InteractiveBackground } from '../components/backgrounds/InteractiveBackground';
export type {
  EffectProps,
  InteractiveBackgroundProps,
} from '../components/backgrounds/InteractiveBackground';
`;
}

function indexHtml(spec: DesignSpec, page?: { name: string; path: string }): string {
  const siteTitle = spec.meta.name.replace(/[<>&"]/g, '');
  const title = page ? `${page.name} · ${siteTitle}` : siteTitle;
  const description = (spec.meta.description ?? siteTitle).replace(/[<>&"]/g, '');
  // Canonical absoluto con el dominio placeholder (mismo string que el
  // sitemap: reemplázalo al desplegar). Absoluto además evita que Vite
  // intente resolverlo como asset durante el build (EISDIR en '/').
  const canonical = `https://TU-DOMINIO.com${page ? `${page.path.replace(/\/$/, '')}/` : '/'}`;
  // Cada página inyecta su ruta para que App.tsx elija qué página renderizar.
  const routeScript = page
    ? `\n    <script>window.__DSG_ROUTE__ = ${JSON.stringify(page.path)};</script>`
    : '';

  return `<!doctype html>
<html lang="${spec.meta.lang ?? 'es'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${description}" />
    <meta name="theme-color" content="${spec.theme.palette.primary}" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" href="/icon.svg" type="image/svg+xml" />
    <link rel="canonical" href="${canonical}" />
    <title>${title}</title>${routeScript}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

/** Sitemap con una URL por página (sustituye el dominio al desplegar). */
/**
 * 404 para hosting estático: GitHub Pages (y la mayoría de servidores)
 * sirven `404.html` automáticamente ante rutas inexistentes. Estilos inline
 * con la paleta del diseño, sin dependencias externas.
 */
function notFoundHtml(spec: DesignSpec): string {
  const tokens = flattenTokens(spec.theme);
  const title = spec.meta.name.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="${spec.meta.lang ?? 'es'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>Página no encontrada · ${title}</title>
    <style>
      * { box-sizing: border-box; }
      body {
        display: grid;
        place-items: center;
        min-height: 100vh;
        margin: 0;
        padding: 1.5rem;
        font-family: system-ui, sans-serif;
        color: ${tokens['color-text']};
        background: ${tokens['color-background']};
      }
      main { max-width: 34rem; text-align: center; }
      .code {
        margin: 0;
        font-size: 4.5rem;
        font-weight: 800;
        line-height: 1;
        color: ${tokens['color-primary']};
      }
      h1 { margin: 0.75rem 0 0.25rem; font-size: 1.5rem; }
      p { margin: 0 0 1.5rem; color: ${tokens['color-text-muted']}; line-height: 1.6; }
      a {
        display: inline-block;
        padding: 0.75rem 1.5rem;
        font-weight: 700;
        color: ${tokens['color-on-primary']};
        background: ${tokens['color-primary']};
        border-radius: 999px;
        text-decoration: none;
      }
      a:hover { filter: brightness(1.08); }
      a:focus-visible { outline: 2px solid ${tokens['color-primary']}; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main>
      <p class="code" aria-hidden="true">404</p>
      <h1>Página no encontrada</h1>
      <p>La página que buscas no existe o se ha cambiado de dirección.</p>
      <a href="/">Volver al inicio</a>
    </main>
  </body>
</html>
`;
}

function sitemapXml(spec: DesignSpec): string {
  const base = 'https://TU-DOMINIO.com';
  const paths = ['/', ...spec.pages.map((page) => `${page.path.replace(/\/$/, '')}/`)];
  const entries = paths
    .map((path) => `  <url>\n    <loc>${base}${path}</loc>\n  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Sustituye ${base} por tu dominio real antes de publicar. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

const ROBOTS_TXT = `User-agent: *
Allow: /

# Sustituye el dominio por el tuyo real.
Sitemap: https://TU-DOMINIO.com/sitemap.xml
`;

/** Config de Vite: con páginas multipágina, cada HTML es una entrada. */
function viteConfig(spec: DesignSpec, isStatic = false): string {
  const pageInputs = spec.pages
    .map((page, index) => `        'page-${index}': '${page.path.replace(/^\//, '')}/index.html',`)
    .join('\n');
  const buildBlock =
    spec.pages.length > 0
      ? `
  build: {
    // Cada página exportada (p. ej. tienda/index.html) es una entrada.
    rollupOptions: {
      input: {
        main: 'index.html',
${pageInputs}
      },
    },
  },`
      : '';
  // Sin backend no hay nada a lo que hacer proxy de /api.
  const proxyBlock = isStatic
    ? ''
    : `
  server: {
    // Proxy al backend del workspace (pnpm dev:api) para evitar CORS.
    proxy: { '/api': 'http://localhost:3001' },
  },`;

  return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Node provee \`process\` al cargar esta config (no hay @types/node en el repo).
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [react()],${proxyBlock}
  // Subrutas de despliegue: VITE_BASE=/mi-repo/ pnpm build (GitHub Pages).
  // Sin definir, todo se publica en la raíz del dominio.
  base: process.env.VITE_BASE || '/',${buildBlock}
});
`;
}

/**
 * GitHub Pages: compila con VITE_BASE=/NOMBRE-REPO/ y publica dist/.
 * Requiere Settings → Pages → Source: GitHub Actions en el repo.
 */
const DEPLOY_WORKFLOW = `name: Deploy a GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

# Mínimo permiso: leer el repo y publicar en Pages.
permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Checkout
        uses: actions/checkout@v7

      - name: Setup pnpm
        uses: pnpm/action-setup@v6

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: pnpm

      - name: Instalar dependencias
        run: pnpm install

      - name: Configurar Pages
        uses: actions/configure-pages@v5

      - name: Build (VITE_BASE = ruta del sitio en Pages)
        run: VITE_BASE=/\${{ github.event.repository.name }}/ pnpm build

      - name: Subir artefacto
        uses: actions/upload-pages-artifact@v4
        with:
          path: dist

      - name: Desplegar
        id: deployment
        uses: actions/deploy-pages@v5
`;

function readme(spec: DesignSpec, isStatic = false): string {
  const quickStart = isStatic
    ? `\`\`\`bash
pnpm install      # o npm install
                  # ¿Cambias de gestor? Borra node_modules y lockfiles antes.
pnpm dev          # servidor de desarrollo (Vite)
pnpm build        # typecheck + build de producción
pnpm preview      # sirve dist/ en local
\`\`\``
    : `\`\`\`bash
pnpm install      # o npm install (instala raíz + server/)
                  # ¿Cambias de gestor? Borra node_modules y lockfiles antes.
pnpm dev:all      # frontend (:5173) + backend (:3001) a la vez
pnpm dev          # solo el frontend (Vite)
pnpm build        # typecheck + build de producción
pnpm start        # producción: backend sirve dist/ en :3001
\`\`\``;

  const aiSection = isStatic
    ? ''
    : `## 🤖 Tu IA implementa la lógica de negocio

Abre **[\`PROMPT.md\`](./PROMPT.md)**: tiene el prompt listo para copiar y
pegar en tu IA (Cursor, Claude, ChatGPT…), con la arquitectura del backend
(\`routers → controllers → services → repositories\`), los endpoints y las
reglas de seguridad. Rellena los huecos de tu negocio y pégalo tal cual.

`;

  const backendTree = isStatic
    ? ''
    : `
server/                    # Backend por capas (Node + Express, JS sin build)
└── src/
    ├── index.js           # Arranque + sirve dist/ en producción
    ├── config/env.js      # Variables de entorno (PORT, API_KEY, DATABASE_URL…)
    ├── routers/           # Rutas HTTP (health, contact, private)
    ├── controllers/       # Entrada HTTP
    ├── services/          # 👈 Lógica de negocio (aquí trabaja tu IA)
    ├── repositories/      # Acceso a datos (hoy en memoria)
    ├── middleware/         # rateLimit (activo) + auth Bearer (API_KEY)
    └── utils/errors.js    # Errores con código HTTP
`;

  const extraFiles = isStatic
    ? ''
    : `
scripts/dev.mjs            # pnpm dev:all
PROMPT.md                  # 👈 Prompt para tu IA
.env.example               # Plantilla de variables de entorno
`;

  const editBullets = [
    '- **Textos e imágenes** → `src/design.ts`',
    '- **Colores y espaciados** → `src/styles/tokens.scss` (o `src/styles/tokens.ts` para JS)',
    '- **Animaciones** → slots `animation` dentro de `design.ts` (entrada/hover)',
    ...(isStatic
      ? []
      : ['- **Lógica de negocio** → `server/src/services` (con la ayuda de tu IA)']),
  ].join('\n');

  return `# ${spec.meta.name}

${spec.meta.description ?? 'Web generada con [designed](https://github.com/JorgeMantinan/designed).'}

## 🚀 Arranque rápido

${quickStart}

${aiSection}## 📁 Estructura

\`\`\`
src/                       # Frontend (React + TS) — tu diseño
├── App.tsx                # Elige la página según la ruta (/tienda)
├── design.ts              # 👈 TODO tu contenido y estructura viven aquí
├── components/
│   ├── primitives/        # Button, Heading, ContactForm, Countdown...
│   ├── cards/             # FeatureCard, PricingCard, FaqList...
│   ├── carousel/          # Carrusel con overlays
│   ├── sections/          # Secciones (grid de 12, fondos, responsive)
│   ├── header/            # Menú superior / esquinado / lateral
│   ├── footer/            # Pie de página
│   └── backgrounds/       # Fondos interactivos (spotlight, ondas...)
├── hooks/                 # useMotion + motor de animación
├── styles/                # tokens.scss (colores), global, motion
└── types/spec.ts          # Tipos estructurales del diseño
${backendTree}${extraFiles}\`\`\`

## ✏️ Qué editar

${editBullets}

## 🔎 SEO multipágina

Cada página exportada tiene su **propio HTML** (\`tienda/index.html\`) con
\`<title>\`, \`meta description\` y \`canonical\` únicos, más \`sitemap.xml\` y
\`robots.txt\` para los buscadores. **Busca y reemplaza \`TU-DOMINIO.com\`**
(en \`sitemap.xml\`, \`robots.txt\` y los \`index.html\`) por tu dominio real
antes de publicar.

## 📲 PWA (instalable)

El export incluye \`manifest.webmanifest\`, \`icon.svg\` (generado con tu
paleta) y \`sw.js\`: la web se puede instalar como app y funciona **sin
conexión** en las navegaciones. Para el icono del instalador de Chrome,
sustituye \`icon.svg\` por \`icon-192.png\`/\`icon-512.png\` y actualiza el
\`manifest\`.

## 🌐 Despliegue en GitHub Pages

1. Sube el proyecto a GitHub.
2. En **Settings → Pages → Source** elige **GitHub Actions**.
3. El workflow \`.github/workflows/deploy.yml\` compila con
   \`VITE_BASE=/NOMBRE-REPO/\` y publica \`dist/\` en
   \`https://USUARIO.github.io/NOMBRE-REPO/\` (cada push a \`main\` republica).
4. Sustituye \`TU-DOMINIO.com\` por esa URL en los \`index.html\`
   (canonical), \`public/sitemap.xml\` y \`public/robots.txt\`.

En cualquier otro hosting (Vercel, Netlify, tu servidor) no hace falta
\`VITE_BASE\`: se publica en la raíz del dominio tal cual \`pnpm build\`.

## 🌍 Idiomas

Si el diseño tiene traducciones (\`design.translations\`), la app muestra un
**conmutador ES/EN** abajo a la derecha: cambia \`meta.lang\` en caliente, el
renderer aplica la tabla de traducciones correspondiente y el \`<html lang>\`
sigue al idioma activo. Sin traducciones no aparece ningún conmutador y la
app se queda en su forma mínima.

## 🎨 Personalización

Los componentes usan CSS custom properties (\`var(--color-primary)\`...), así que
cambiar un token en \`:root\` repinta toda la web. Cada componente tiene su
\`*.module.scss\` junto al \`.tsx\` para ajustes finos.

## 🔒 Seguridad al desplegar

Al publicar, añade cabeceras HTTP de seguridad en tu servidor o CDN:
Content-Security-Policy, \`X-Content-Type-Options: nosniff\`,
\`X-Frame-Options: DENY\`, \`Referrer-Policy\` y HSTS (https).
El repositorio de designed incluye un ejemplo completo en \`next.config.ts\`.

## 🎨 Personalización

MIT · Generado con designed.
`;
}

/** Static, spec-dependent project files. */
export function staticFiles(spec: DesignSpec, options: { static?: boolean } = {}): ExportedFile[] {
  const isStatic = options.static === true;
  // Cada página extra tiene SU HTML (tienda/index.html) con title,
  // description, canonical y la ruta inyectada para App.tsx.
  const pageHtmlFiles = spec.pages.map((page) => ({
    path: `${page.path.replace(/^\//, '')}/index.html`,
    content: indexHtml(spec, page),
  }));

  return [
    { path: 'package.json', content: packageJson(spec, isStatic) },
    { path: 'vite.config.ts', content: viteConfig(spec, isStatic) },
    { path: 'tsconfig.json', content: TSCONFIG },
    { path: '.gitignore', content: GITIGNORE },
    // Sin backend no hay workspaces que declarar.
    ...(isStatic ? [] : [{ path: 'pnpm-workspace.yaml', content: PNPM_WORKSPACE }]),
    { path: 'index.html', content: indexHtml(spec) },
    ...pageHtmlFiles,
    // 404 para hosting estático (GitHub Pages lo sirve automáticamente).
    { path: '404.html', content: notFoundHtml(spec) },
    // Despliegue opcional en GitHub Pages (ver README).
    { path: '.github/workflows/deploy.yml', content: DEPLOY_WORKFLOW },
    // Vite solo copia public/ a dist: los estáticos viven ahí.
    { path: 'public/manifest.webmanifest', content: webManifest(spec) },
    { path: 'public/icon.svg', content: iconSvg(spec) },
    { path: 'public/sw.js', content: SERVICE_WORKER },
    { path: 'public/sitemap.xml', content: sitemapXml(spec) },
    { path: 'public/robots.txt', content: ROBOTS_TXT },
    { path: 'README.md', content: readme(spec, isStatic) },
    { path: 'src/vite-env.d.ts', content: VITE_ENV },
    { path: 'src/main.tsx', content: MAIN_TSX },
    { path: 'src/App.tsx', content: appTsx(spec) },
    { path: 'src/design.ts', content: designTs(spec) },
    { path: 'src/styles/tokens.ts', content: tokensTs(spec) },
    { path: 'src/styles/tokens.scss', content: toScssVariables(spec.theme) },
    { path: 'src/types/spec.ts', content: TYPES_SPEC },
    { path: 'src/hooks/animations.ts', content: hooksAnimationsTs() },
  ];
}
