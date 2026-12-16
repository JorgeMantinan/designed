import { applyTranslations } from '@designed/components/translations';
import type { DesignSpec, PageSpec } from '@designed/schema';

import type { ExportedFile } from './index';
import { footerHtml, headerHtml, hrefMap, sectionHtml, stylesCss } from './plain-files';
import { slugify } from './static-files';

/**
 * Export "Astro": el mismo sitio del HTML plano, pero como proyecto Astro
 * compilable. Decisiones:
 *
 * - `build.format: 'file'` genera ficheros planos (`index.html`,
 *   `tienda.html`…) → los MISMOS enlaces relativos del HTML plano
 *   funcionan en cualquier hosting estático.
 * - El HTML de las secciones viaja en `src/content.ts` y se inyecta con
 *   `set:html`: el texto del usuario nunca se interpreta como código
 *   `.astro` (llaves, backticks, etc.).
 * - El CSS se importa en el layout (patrón Astro canónico: Vite lo emite
 *   con hash en `dist/_astro/`).
 * - Cero JavaScript en el resultado: Astro no añade islands porque no hay
 *   islas que hidratar (todo es HTML + CSS).
 */

/** Major de Astro exigido (Astro7 requiere Node ≥22.23.4). */
const ASTRO_VERSION = '^7.5.0';

const ASTRO_CONFIG = `// @ts-check
import { defineConfig } from 'astro/config';

// \`build.format: 'file'\` genera ficheros planos (index.html, tienda.html…):
// los enlaces relativos del diseño funcionan en cualquier hosting estático.
export default defineConfig({
  build: { format: 'file' },
});
`;

const TSCONFIG = `{
  "extends": "astro/tsconfigs/strict",
  "include": ["src/**/*"],
  "exclude": ["dist"]
}
`;

const GITIGNORE = `node_modules/
dist/
.astro/
`;

function packageJson(design: DesignSpec): string {
  return `${JSON.stringify(
    {
      name: slugify(design.meta.name),
      version: '0.1.0',
      private: true,
      type: 'module',
      scripts: {
        dev: 'astro dev',
        build: 'astro build',
        preview: 'astro preview',
      },
      dependencies: { astro: ASTRO_VERSION },
      engines: { node: '>=22.23.4' },
    },
    null,
    2,
  )}\n`;
}

function readme(design: DesignSpec): string {
  return `# ${design.meta.name} — Astro

Sitio generado con **[designed](https://github.com/JorgeMantinan/designed)**
como proyecto **Astro** estático: sin backend, sin JavaScript y sin
dependencias más allá de Astro.

## Requisitos

- **Node.js ≥22.23.4** (lo exige Astro7).

## Desarrollo

\`\`\`bash
pnpm install   # o: npm install
pnpm dev       # → http://localhost:4321
\`\`\`

## Compilar

\`\`\`bash
pnpm build     # → dist/
\`\`\`

El resultado es HTML plano: \`index.html\`, tus páginas (\`tienda.html\`…),
\`styles.css\` y las imágenes subidas en \`uploads/\`. Los enlaces apuntan a
esos ficheros (Astro en modo \`file\`), así que sirven en **cualquier
hosting estático**. En \`astro dev\`, las páginas extra se sirven en
\`/ruta\` (sin \`.html\`).

## Despliegue

Sube el contenido de \`dist/\` a tu hosting (Netlify, Vercel, GitHub Pages,
Apache…). No necesita variables de entorno.
`;
}

function baseLayout(design: DesignSpec): string {
  return `---
import '../styles/global.css';
import { headerHtml, footerHtml } from '../chrome';

interface Props {
  title: string;
  description?: string;
}

const { title, description } = Astro.props;
const lang = ${JSON.stringify(design.meta.lang)};
---
<!doctype html>
<html lang={lang}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    {description && <meta name="description" content={description} />}
  </head>
  <body>
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <Fragment set:html={headerHtml} />
    <main id="contenido">
      <slot />
    </main>
    <Fragment set:html={footerHtml} />
  </body>
</html>
`;
}

function pageAstro(design: DesignSpec, page: PageSpec | null): string {
  const path = page ? page.path : '/';
  const title = page ? `${page.name} · ${design.meta.name}` : design.meta.name;
  const description = design.meta.description
    ? ` description=${JSON.stringify(design.meta.description)}`
    : '';

  return `---
import BaseLayout from '../layouts/BaseLayout.astro';
import { pageSections } from '../content';

const sections = pageSections[${JSON.stringify(path)}];
---
<BaseLayout title=${JSON.stringify(title)}${description}>
  <Fragment set:html={sections} />
</BaseLayout>
`;
}

const NOT_FOUND_ASTRO = `---
import BaseLayout from '../layouts/BaseLayout.astro';
---
<BaseLayout title="Página no encontrada">
  <div class="not-found">
    <h1>Página no encontrada</h1>
    <p>La página que buscas no existe o ha cambiado de dirección.</p>
    <p><a class="btn btn-solid" href="index.html">Volver al inicio</a></p>
  </div>
</BaseLayout>
`;

/**
 * Genera el proyecto Astro del diseño: config + layout + chrome + contenido
 * por páginas + CSS. Aplica las traducciones vigentes (`meta.lang`).
 */
export function astroFiles(spec: DesignSpec): ExportedFile[] {
  const design = applyTranslations(spec);
  const files = hrefMap(design);

  const chrome = [
    '// Cabecera y pie compartidos — generado por designed.',
    `export const lang = ${JSON.stringify(design.meta.lang)};`,
    `export const headerHtml = ${JSON.stringify(headerHtml(design.header, files))};`,
    `export const footerHtml = ${JSON.stringify(footerHtml(design.footer, files))};`,
    '',
  ].join('\n');

  const homeSections = design.sections.map((section) => sectionHtml(section, files)).join('\n');
  const content = [
    '// Contenido de las páginas (HTML de secciones) — generado por designed.',
    '// Se inyecta con `set:html` para que el texto del usuario nunca se',
    '// interprete como código .astro (llaves, backticks, etc.).',
    'export const pageSections: Record<string, string> = {',
    `  '/': ${JSON.stringify(homeSections)},`,
    ...design.pages.map(
      (page) =>
        `  ${JSON.stringify(page.path)}: ${JSON.stringify(
          page.sections.map((section) => sectionHtml(section, files)).join('\n'),
        )},`,
    ),
    '};',
    '',
  ].join('\n');

  const pages: ExportedFile[] = [
    { path: 'src/pages/index.astro', content: pageAstro(design, null) },
    ...design.pages.map((page) => ({
      path: `src/pages/${slugify(page.path.replace(/^\//, ''))}.astro`,
      content: pageAstro(design, page),
    })),
  ];

  return [
    { path: 'package.json', content: packageJson(design) },
    { path: 'astro.config.mjs', content: ASTRO_CONFIG },
    { path: 'tsconfig.json', content: TSCONFIG },
    { path: '.gitignore', content: GITIGNORE },
    { path: 'README.md', content: readme(design) },
    { path: 'src/layouts/BaseLayout.astro', content: baseLayout(design) },
    { path: 'src/chrome.ts', content: chrome },
    { path: 'src/content.ts', content: content },
    { path: 'src/styles/global.css', content: stylesCss(design) },
    { path: 'src/pages/404.astro', content: NOT_FOUND_ASTRO },
    ...pages,
  ].sort((left, right) => left.path.localeCompare(right.path));
}
