import { parseDesignSpec } from '@designed/schema';
import { exampleDesignSpec, minimalDesignSpec } from '@designed/schema/fixtures';
import { describe, expect, it } from 'vitest';

import { astroFiles } from './astro-files';
import type { ExportedProject } from './index';

function parse(input: unknown) {
  const result = parseDesignSpec(input);
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
}

/** Spec con una página extra para comprobar el multi-página. */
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

describe('astroFiles (export Astro)', () => {
  it('genera la estructura completa de un proyecto Astro', () => {
    const paths = astroFiles(specConPagina()).map((file) => file.path);
    for (const required of [
      'package.json',
      'astro.config.mjs',
      'tsconfig.json',
      '.gitignore',
      'README.md',
      'src/layouts/BaseLayout.astro',
      'src/chrome.ts',
      'src/content.ts',
      'src/styles/global.css',
      'src/pages/index.astro',
      'src/pages/tienda.astro',
      'src/pages/404.astro',
    ]) {
      expect(paths, required).toContain(required);
    }
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('declara Astro con el formato de ficheros planos', () => {
    const files = astroFiles(parse(minimalDesignSpec));
    const pkg = JSON.parse(contentOf(files, 'package.json')) as {
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies.astro).toMatch(/^\^\d+/);
    expect(pkg.scripts.build).toBe('astro build');
    expect(contentOf(files, 'astro.config.mjs')).toContain("format: 'file'");
  });

  it('no emite ningún <script> en el proyecto', () => {
    for (const file of astroFiles(specConPagina())) {
      const content = typeof file.content === 'string' ? file.content : '';
      if (/\.(astro|css|ts|mjs|md)$/.test(file.path)) {
        expect(content.toLowerCase(), file.path).not.toContain('<script');
      }
    }
  });

  it('el chrome y el contenido viajan como strings con set:html', () => {
    const files = astroFiles(specConPagina());

    // Cabecera/pie en chrome.ts (JSON seguro) y páginas que inyectan con set:html.
    expect(contentOf(files, 'src/chrome.ts')).toContain('export const headerHtml = "<header');
    expect(contentOf(files, 'src/pages/index.astro')).toContain('<Fragment set:html={sections} />');
    expect(contentOf(files, 'src/pages/tienda.astro')).toContain('pageSections["/tienda"]');

    // El HTML del usuario va en content.ts, nunca inlineado en el template.
    const content = contentOf(files, 'src/content.ts');
    expect(content).toContain("'/': ");
    expect(content).toContain('"/tienda": ');
    expect(content).toContain('<section');
  });

  it('reescribe los enlaces internos a los ficheros .html', () => {
    const chrome = contentOf(astroFiles(specConPagina()), 'src/chrome.ts');
    // El HTML va escapado dentro del string JSON de chrome.ts.
    expect(chrome).toContain('href=\\"index.html\\"');
    expect(chrome).toContain('href=\\"#inicio\\"');
    expect(chrome).toContain('https://github.com/ejemplo');
    // Las páginas extra tienen su propio .astro con su clave en content.
    expect(contentOf(astroFiles(specConPagina()), 'src/pages/tienda.astro')).toContain(
      'pageSections["/tienda"]',
    );
  });

  it('el título y la descripción llegan al layout por página', () => {
    const files = astroFiles(specConPagina());
    expect(contentOf(files, 'src/pages/index.astro')).toContain('title="Nébula Studio"');
    const tienda = contentOf(files, 'src/pages/tienda.astro');
    expect(tienda).toContain('title="Tienda · Nébula Studio"');
    expect(tienda).toContain('description=');
  });

  it('el CSS lleva los tokens del tema', () => {
    const css = contentOf(astroFiles(parse(minimalDesignSpec)), 'src/styles/global.css');
    expect(css).toContain('--color-primary: #6C5CE7');
    expect(css).toContain('--font-body');
  });

  it('el layout aplica el idioma del diseño', () => {
    const layout = contentOf(astroFiles(parse(minimalDesignSpec)), 'src/layouts/BaseLayout.astro');
    expect(layout).toContain('const lang = "es";');
    expect(layout).toContain('<html lang={lang}>');
    expect(layout).toContain('<main id="contenido">');
  });
});
