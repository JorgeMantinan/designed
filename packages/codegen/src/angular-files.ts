import { applyTranslations } from '@designed/components/translations';
import type { DesignSpec } from '@designed/schema';

import type { ExportedFile } from './index';
import { footerHtml, headerHtml, sectionHtml, stylesCss } from './plain-files';
import { slugify } from './static-files';

/**
 * Export "Angular": proyecto standalone (Angular22) que renderiza el
 * diseño como HTML seguro. Decisiones:
 *
 * - El HTML de las páginas viaja en `src/app/pages.ts` y se inyecta con
 *   `[innerHTML]` + `bypassSecurityTrustHtml`: el contenido es generado
 *   por designed (escapado con `esc()`) y NUNCA se compila como template
 *   de Angular (las llaves o directivas del texto de usuario no podrían
 *   romper la compilación).
 * - Los hrefs se dejan como rutas del spec (`/tienda`): un interceptor
 *   de clicks en `AppComponent` navega con el Router (SPA sin recargas);
 *   anclas, externos y mailto conservan el comportamiento nativo.
 * - El CSS va en `src/styles.css` declarado en `angular.json`.
 */

/** Versión de Angular (la estable a diciembre de2026; Node ≥22.22.3). */
const ANGULAR_VERSION = '^22.3.2';

function packageJson(design: DesignSpec): string {
  return `${JSON.stringify(
    {
      name: slugify(design.meta.name),
      version: '0.1.0',
      private: true,
      scripts: {
        start: 'ng serve',
        build: 'ng build',
        serve: 'ng serve',
      },
      dependencies: {
        '@angular/common': ANGULAR_VERSION,
        '@angular/compiler': ANGULAR_VERSION,
        '@angular/core': ANGULAR_VERSION,
        '@angular/platform-browser': ANGULAR_VERSION,
        '@angular/router': ANGULAR_VERSION,
        rxjs: '~7.8.0',
        tslib: '^2.3.0',
        'zone.js': '^0.16.4',
      },
      devDependencies: {
        '@angular/build': ANGULAR_VERSION,
        '@angular/cli': ANGULAR_VERSION,
        // `typescript` no se fija: lo resuelve el peer range de @angular/build.
      },
      engines: { node: '^22.22.3 || ^24.15.0 || >=26.0.0' },
    },
    null,
    2,
  )}\n`;
}

const ANGULAR_JSON = `${JSON.stringify(
  {
    $schema: './node_modules/@angular/cli/lib/config/schema.json',
    version: 1,
    newProjectRoot: 'projects',
    projects: {
      site: {
        projectType: 'application',
        root: '',
        sourceRoot: 'src',
        prefix: 'app',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: {
              browser: 'src/main.ts',
              index: 'index.html',
              tsConfig: 'tsconfig.app.json',
              assets: [{ glob: '**/*', input: 'public' }],
              styles: ['src/styles.css'],
              outputPath: 'dist/site',
            },
          },
          serve: {
            builder: '@angular/build:dev-server',
          },
        },
      },
    },
  },
  null,
  2,
)}
`;

const TSCONFIG = `${JSON.stringify(
  {
    compileOnSave: false,
    compilerOptions: {
      strict: true,
      noImplicitOverride: true,
      noPropertyAccessFromIndexSignature: true,
      noImplicitReturns: true,
      noFallthroughCasesInSwitch: true,
      skipLibCheck: true,
      isolatedModules: true,
      esModuleInterop: true,
      experimentalDecorators: true,
      moduleResolution: 'bundler',
      importHelpers: true,
      target: 'ES2022',
      module: 'ES2022',
    },
    angularCompilerOptions: {
      enableI18nLegacyMessageIdFormat: false,
      strictInjectionParameters: true,
      strictInputAccessModifiers: true,
      strictTemplates: true,
    },
  },
  null,
  2,
)}
`;

const TSCONFIG_APP = `${JSON.stringify(
  {
    extends: './tsconfig.json',
    compilerOptions: { outDir: './out-tsc/app', types: [] },
    files: ['src/main.ts'],
    include: ['src/**/*.d.ts'],
  },
  null,
  2,
)}
`;

const GITIGNORE = `node_modules/
dist/
.angular/
`;

function readme(design: DesignSpec): string {
  return `# ${design.meta.name} — Angular

Sitio generado con **[designed](https://github.com/JorgeMantinan/designed)**
como proyecto **Angular standalone** (v22): el diseño se sirve como HTML
seguro dentro de las páginas del router.

## Requisitos

- **Node.js ^22.22.3, ^24.15.0 o ≥26** (lo exige Angular22).

## Desarrollo

\`\`\`bash
npm install
npm start     # → http://localhost:4200
\`\`\`

## Compilar

\`\`\`bash
npm run build # → dist/site/browser/
\`\`\`

Los enlaces del diseño navegan con el **Router de Angular** (SPA sin
recargas); anclas (\`#…\`), enlaces externos y \`mailto:\` usan el
comportamiento nativo del navegador. Sube \`dist/site/browser/\` a tu
hosting estático.
`;
}

function indexHtml(design: DesignSpec): string {
  const title = design.meta.name;
  const description = design.meta.description
    ? `\n  <meta name="description" content="${escapeAttr(design.meta.description)}" />`
    : '';
  return `<!doctype html>
<html lang="${escapeAttr(design.meta.lang)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeAttr(title)}</title>${description}
  <base href="/" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
  <app-root></app-root>
</body>
</html>
`;
}

/** Escapado mínimo para atributos del shell (el HTML del diseño ya va escapado). */
function escapeAttr(value: string): string {
  return value.replace(/[&<>"]/g, (char) =>
    char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : '&quot;',
  );
}

const MAIN_TS = `import { bootstrapApplication } from '@angular/platform-browser';

import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  console.error(error);
});
`;

const APP_CONFIG = `import { type ApplicationConfig } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
  ],
};
`;

const APP_COMPONENT = `import { Component, HostListener, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

/**
 * Raíz del sitio: outlet del router + interceptor de enlaces. Los
 * \`<a href="/ruta">\` del diseño navegan con el Router (sin recarga);
 * anclas, externos y mailto conservan su comportamiento nativo.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: \`
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <router-outlet />
  \`,
})
export class AppComponent {
  private readonly router = inject(Router);

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href') ?? '';
    const path = href.startsWith('#/') ? href.slice(1) : href.startsWith('/') ? href : null;
    if (path === null) return;
    event.preventDefault();
    void this.router.navigateByUrl(path);
  }
}
`;

const PAGE_COMPONENT = `import { Component, inject } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';

import { PAGE_CHROME, pageSections } from './pages';

/**
 * Página del diseño: chrome + secciones inyectados como HTML seguro.
 * El contenido lo genera designed (todo el texto va escapado con \`esc()\`),
 * así que se marca con \`bypassSecurityTrustHtml\`: es HTML propio, no
 * input sin sanitizar. Así el texto de usuario NUNCA se compila como
 * template de Angular (llaves, directivas, etc.).
 */
@Component({
  selector: 'app-page',
  template: \`
    <div [innerHTML]="header"></div>
    <main id="contenido" [innerHTML]="content"></main>
    <div [innerHTML]="footer"></div>
  \`,
})
export class PageComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly route = inject(ActivatedRoute);

  readonly header = this.sanitizer.bypassSecurityTrustHtml(PAGE_CHROME.header);
  readonly footer = this.sanitizer.bypassSecurityTrustHtml(PAGE_CHROME.footer);

  get content(): SafeHtml {
    const key = (this.route.snapshot.data['page'] as string) ?? '/';
    return this.sanitizer.bypassSecurityTrustHtml(pageSections[key] ?? '');
  }
}
`;

const NOT_FOUND_COMPONENT = `import { Component } from '@angular/core';

@Component({
  selector: 'app-not-found',
  template: \`
    <main class="not-found">
      <h1>Página no encontrada</h1>
      <p>La página que buscas no existe o ha cambiado de dirección.</p>
      <p><a class="btn btn-solid" href="/">Volver al inicio</a></p>
    </main>
  \`,
})
export class NotFoundComponent {}
`;

/**
 * Genera el proyecto Angular del diseño. Los hrefs NO se reescriben a
 * ficheros `.html` (no existen en una SPA): viajan como rutas y el
 * interceptor del `AppComponent` los gestiona con el Router.
 */
export function angularFiles(spec: DesignSpec): ExportedFile[] {
  const design = applyTranslations(spec);
  // Mapa vacío: `rewriteHref` deja las rutas originales intactas.
  const files = new Map<string, string>();

  const chrome = [
    '// Chrome (cabecera y pie) del sitio — generado por designed.',
    '// Se inyecta con [innerHTML] en page.component.ts.',
    `export const PAGE_CHROME: { header: string; footer: string } = {`,
    `  header: ${JSON.stringify(headerHtml(design.header, files))},`,
    `  footer: ${JSON.stringify(footerHtml(design.footer, files))},`,
    '};',
    '',
  ].join('\n');

  const homeSections = design.sections.map((section) => sectionHtml(section, files)).join('\n');
  const content = [
    '// Secciones de cada página (HTML) — generado por designed.',
    '// Se inyectan con [innerHTML]: el texto del usuario no se compila',
    '// como template de Angular.',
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
    'export const PAGE_KEYS: string[] = Object.keys(pageSections);',
    '',
  ].join('\n');

  const routes = [
    "import type { Routes } from '@angular/router';",
    '',
    "import { NotFoundComponent } from './not-found.component';",
    "import { PageComponent } from './page.component';",
    "import { PAGE_KEYS } from './pages';",
    '',
    '/** Rutas: una por página del diseño + comodín404. */',
    'export const routes: Routes = [',
    "  { path: '', component: PageComponent, data: { page: '/' } },",
    "  ...PAGE_KEYS.filter((key) => key !== '/').map((key) => ({",
    "    path: key.replace(/^\\//, ''),",
    '    component: PageComponent,',
    '    data: { page: key },',
    '  })),',
    "  { path: '**', component: NotFoundComponent },",
    '];',
    '',
  ].join('\n');

  return [
    { path: 'package.json', content: packageJson(design) },
    { path: 'angular.json', content: ANGULAR_JSON },
    { path: 'tsconfig.json', content: TSCONFIG },
    { path: 'tsconfig.app.json', content: TSCONFIG_APP },
    { path: '.gitignore', content: GITIGNORE },
    { path: 'README.md', content: readme(design) },
    { path: 'index.html', content: indexHtml(design) },
    { path: 'src/main.ts', content: MAIN_TS },
    { path: 'src/styles.css', content: stylesCss(design) },
    { path: 'src/app/app.config.ts', content: APP_CONFIG },
    { path: 'src/app/app.component.ts', content: APP_COMPONENT },
    { path: 'src/app/app.routes.ts', content: routes },
    { path: 'src/app/page.component.ts', content: PAGE_COMPONENT },
    { path: 'src/app/not-found.component.ts', content: NOT_FOUND_COMPONENT },
    { path: 'src/app/pages.ts', content: chrome + content },
  ].sort((left, right) => left.path.localeCompare(right.path));
}
