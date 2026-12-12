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

function packageJson(spec: DesignSpec): string {
  const slug = slugify(spec.meta.name);
  return `${JSON.stringify(
    {
      name: slug,
      version: '0.1.0',
      private: true,
      type: 'module',
      // Workspace: raíz (frontend) + server (backend por capas).
      workspaces: ['server'],
      scripts: {
        dev: 'vite',
        'dev:api': 'node --watch server/src/index.js',
        'dev:all': 'node scripts/dev.mjs',
        build: 'tsc --noEmit && vite build',
        preview: 'vite preview',
        start: 'node server/src/index.js',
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
`;

function appTsx(spec: DesignSpec): string {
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
  // Canonical relativo (el dominio lo define el despliegue).
  const canonical = page ? `${page.path.replace(/\/$/, '')}/` : '/';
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
function viteConfig(spec: DesignSpec): string {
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

  return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy al backend del workspace (pnpm dev:api) para evitar CORS.
    proxy: { '/api': 'http://localhost:3001' },
  },${buildBlock}
});
`;
}

function readme(spec: DesignSpec): string {
  return `# ${spec.meta.name}

${spec.meta.description ?? 'Web generada con [designed](https://github.com/JorgeMantinan/designed).'}

## 🚀 Arranque rápido

\`\`\`bash
pnpm install      # o npm install (instala raíz + server/)
                  # ¿Cambias de gestor? Borra node_modules y lockfiles antes.
pnpm dev:all      # frontend (:5173) + backend (:3001) a la vez
pnpm dev          # solo el frontend (Vite)
pnpm build        # typecheck + build de producción
pnpm start        # producción: backend sirve dist/ en :3001
\`\`\`

## 🤖 Tu IA implementa la lógica de negocio

Abre **[\`PROMPT.md\`](./PROMPT.md)**: tiene el prompt listo para copiar y
pegar en tu IA (Cursor, Claude, ChatGPT…), con la arquitectura del backend
(\`routers → controllers → services → repositories\`), los endpoints y las
reglas de seguridad. Rellena los huecos de tu negocio y pégalo tal cual.

## 📁 Estructura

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

scripts/dev.mjs            # pnpm dev:all
PROMPT.md                  # 👈 Prompt para tu IA
.env.example               # Plantilla de variables de entorno
\`\`\`

## ✏️ Qué editar

- **Textos e imágenes** → \`src/design.ts\`
- **Colores y espaciados** → \`src/styles/tokens.scss\` (o \`src/styles/tokens.ts\` para JS)
- **Animaciones** → slots \`animation\` dentro de \`design.ts\` (entrada/hover)
- **Lógica de negocio** → \`server/src/services\` (con la ayuda de tu IA)

## 🔎 SEO multipágina

Cada página exportada tiene su **propio HTML** (\`tienda/index.html\`) con
\`<title>\`, \`meta description\` y \`canonical\` únicos, más \`sitemap.xml\` y
\`robots.txt\` para los buscadores. Sustituye \`https://TU-DOMINIO.com\` por tu
dominio real en \`sitemap.xml\` y \`robots.txt\` antes de publicar.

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
export function staticFiles(spec: DesignSpec): ExportedFile[] {
  // Cada página extra tiene SU HTML (tienda/index.html) con title,
  // description, canonical y la ruta inyectada para App.tsx.
  const pageHtmlFiles = spec.pages.map((page) => ({
    path: `${page.path.replace(/^\//, '')}/index.html`,
    content: indexHtml(spec, page),
  }));

  return [
    { path: 'package.json', content: packageJson(spec) },
    { path: 'vite.config.ts', content: viteConfig(spec) },
    { path: 'tsconfig.json', content: TSCONFIG },
    { path: '.gitignore', content: GITIGNORE },
    { path: 'pnpm-workspace.yaml', content: PNPM_WORKSPACE },
    { path: 'index.html', content: indexHtml(spec) },
    ...pageHtmlFiles,
    { path: 'sitemap.xml', content: sitemapXml(spec) },
    { path: 'robots.txt', content: ROBOTS_TXT },
    { path: 'README.md', content: readme(spec) },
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
