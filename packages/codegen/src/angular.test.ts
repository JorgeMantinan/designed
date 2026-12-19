import { parseDesignSpec } from '@designed/schema';
import { exampleDesignSpec, minimalDesignSpec } from '@designed/schema/fixtures';
import { describe, expect, it } from 'vitest';

import { angularFiles } from './angular-files';
import type { ExportedProject } from './index';

function parse(input: unknown) {
  const result = parseDesignSpec(input);
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
}

/** Spec con una página extra para comprobar el router multipágina. */
function specConPagina() {
  const input = structuredClone(exampleDesignSpec) as Record<string, unknown>;
  input.pages = [
    {
      id: 'pg-tienda',
      name: 'Tienda',
      path: '/tienda',
      sections: [
        {
          id: 'sec-tienda',
          rows: [
            {
              id: 'fila-tienda',
              columns: [
                {
                  id: 'col-tienda',
                  components: [{ type: 'heading', id: 'tit-tienda', level: 1, text: 'Mi tienda' }],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
  return parse(input);
}

function contentOf(files: ExportedProject, path: string): string {
  const file = files.find((candidate) => candidate.path === path);
  expect(file, `Falta el archivo ${path}`).toBeDefined();
  return file!.content as string;
}

describe('angularFiles (export Angular)', () => {
  it('genera la estructura de un proyecto Angular standalone', () => {
    const paths = angularFiles(specConPagina()).map((file) => file.path);
    for (const required of [
      'package.json',
      'angular.json',
      'tsconfig.json',
      'tsconfig.app.json',
      '.gitignore',
      'README.md',
      'index.html',
      'src/main.ts',
      'src/styles.css',
      'src/app/app.config.ts',
      'src/app/app.component.ts',
      'src/app/app.routes.ts',
      'src/app/page.component.ts',
      'src/app/not-found.component.ts',
      'src/app/pages.ts',
    ]) {
      expect(paths, required).toContain(required);
    }
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('declara Angular con el builder de aplicación y scripts ng', () => {
    const files = angularFiles(parse(minimalDesignSpec));
    const pkg = JSON.parse(contentOf(files, 'package.json')) as {
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.dependencies['@angular/core']).toMatch(/^\^22/);
    expect(pkg.devDependencies['@angular/cli']).toMatch(/^\^22/);
    expect(pkg.scripts.build).toBe('ng build');
    const config = JSON.parse(contentOf(files, 'angular.json')) as {
      projects: Record<string, { architect: Record<string, { builder: string }> }>;
    };
    expect(config.projects['site']!.architect['build']!.builder).toBe('@angular/build:application');
  });

  it('no emite ningún <script> en el proyecto', () => {
    for (const file of angularFiles(specConPagina())) {
      const content = typeof file.content === 'string' ? file.content : '';
      if (/\.(html|css|ts|mjs|md)$/.test(file.path)) {
        expect(content.toLowerCase(), file.path).not.toContain('<script');
      }
    }
  });

  it('el contenido viaja en pages.ts y se inyecta con innerHTML seguro', () => {
    const files = angularFiles(specConPagina());
    const pages = contentOf(files, 'src/app/pages.ts');
    expect(pages).toContain('export const PAGE_CHROME');
    expect(pages).toContain('"<header');
    expect(pages).toMatch(/'\/': /);
    expect(pages).toMatch(/"\/tienda": /);
    expect(pages).toContain('<section');
    expect(pages).toContain('export const PAGE_KEYS');

    const pageComponent = contentOf(files, 'src/app/page.component.ts');
    expect(pageComponent).toContain('bypassSecurityTrustHtml');
    expect(pageComponent).toContain('[innerHTML]="content"');
    expect(pageComponent).toContain('SafeHtml');
  });

  it('las rutas del router cubren todas las páginas y el404', () => {
    const routes = contentOf(angularFiles(specConPagina()), 'src/app/app.routes.ts');
    expect(routes).toContain("path: ''");
    expect(routes).toContain('PAGE_KEYS.filter');
    expect(routes).toContain("path: '**'");
    expect(routes).toContain('PageComponent');
    expect(routes).toContain('NotFoundComponent');
    expect(routes).toContain("data: { page: '/' }");
  });

  it('los hrefs quedan como RUTAS (sin reescribir a .html)', () => {
    const pages = contentOf(angularFiles(specConPagina()), 'src/app/pages.ts');
    // El interceptor del AppComponent navega con el Router (HTML escapado
    // dentro del string JSON de pages.ts).
    expect(pages).toContain('href=\\"/\\"');
    expect(pages).not.toContain('index.html');
    expect(pages).not.toContain('tienda.html');
    const app = contentOf(angularFiles(specConPagina()), 'src/app/app.component.ts');
    expect(app).toContain('router.navigateByUrl');
    expect(app).toContain('@HostListener');
  });

  it('index.html trae base href, lang y el shell de Angular', () => {
    const html = contentOf(angularFiles(parse(minimalDesignSpec)), 'index.html');
    expect(html).toContain('<base href="/" />');
    expect(html).toContain('<html lang="es">');
    expect(html).toContain('<app-root></app-root>');
  });

  it('el CSS lleva los tokens del tema', () => {
    const css = contentOf(angularFiles(parse(minimalDesignSpec)), 'src/styles.css');
    expect(css).toContain('--color-primary: #6C5CE7');
    expect(css).toContain('--font-body');
  });
});
