import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  DESIGN_SPEC_VERSION,
  collectIds,
  type designSpecSchema,
  findDuplicateIds,
  parseDesignSpec,
} from './design-spec';
import { exampleDesignSpec, minimalDesignSpec } from './fixtures';

type DesignSpecInput = z.input<typeof designSpecSchema>;

/** Deep clone typed as a mutable spec input (defaults become optional props). */
function cloneMinimal(): DesignSpecInput {
  return JSON.parse(JSON.stringify(minimalDesignSpec)) as DesignSpecInput;
}

function cloneExample(): DesignSpecInput {
  return JSON.parse(JSON.stringify(exampleDesignSpec)) as DesignSpecInput;
}

describe('DESIGN_SPEC_VERSION', () => {
  it('es 1', () => {
    expect(DESIGN_SPEC_VERSION).toBe(1);
  });
});

describe('parseDesignSpec', () => {
  it('acepta el diseño de ejemplo completo', () => {
    const result = parseDesignSpec(exampleDesignSpec);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.sections).toHaveLength(8);
    expect(result.data.header.layout).toBe('angled');
    expect(result.data.meta.name).toBe('Nébula Studio');
  });

  it('rellena todos los defaults del spec mínimo', () => {
    const result = parseDesignSpec(minimalDesignSpec);

    expect(result.success).toBe(true);
    if (!result.success) return;

    const spec = result.data;
    expect(spec.meta.lang).toBe('es');
    expect(spec.header.layout).toBe('top');
    expect(spec.header.sticky).toBe(true);
    expect(spec.header.brand.name).toBe('My site');
    expect(spec.header.itemAnimation).toEqual({
      type: 'underline',
      durationMs: 200,
      easing: 'ease',
      intensity: 0.5,
    });
    expect(spec.footer.newsletter).toBe(false);
    expect(spec.footer.legal).toEqual([]);
    expect(spec.theme.typography.scale).toBe('normal');
    expect(spec.theme.spacing.sectionYPx).toBe(64);
    expect(spec.sections[0]?.kind).toBe('generic');
    expect(spec.sections[0]?.width).toBe('contained');
    expect(spec.sections[0]?.minHeight).toBe('auto');
    expect(spec.sections[0]?.parallax).toBe(false);

    const heading = spec.sections[0]?.rows[0]?.columns[0]?.components[0];
    expect(heading?.type).toBe('heading');
    if (heading?.type === 'heading') {
      expect(heading.level).toBe(2);
      expect(heading.align).toBe('left');
      expect(heading.tone).toBe('default');
    }
  });

  it('acepta iluminación por sección y por botón (default none)', () => {
    const input = cloneMinimal();
    input.sections = [
      {
        id: 's-luz',
        lighting: 'rembrandt',
        rows: [
          {
            id: 'fila',
            columns: [
              {
                id: 'col',
                components: [
                  {
                    type: 'buttonGroup' as const,
                    id: 'grupo',
                    buttons: [{ id: 'btn', label: 'Ir', lighting: 'golden-hour' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];
    input.header = {
      ...(input.header ?? {}),
      cta: { id: 'cta', label: 'Go', lighting: 'neon-light' },
    };

    const ok = parseDesignSpec(input);
    expect(ok.success).toBe(true);
    if (!ok.success) return;
    expect(ok.data.sections[0]?.lighting).toBe('rembrandt');
    const group = ok.data.sections[0]?.rows[0]?.columns[0]?.components[0];
    expect(group?.type).toBe('buttonGroup');
    if (group?.type === 'buttonGroup') expect(group.buttons[0]?.lighting).toBe('golden-hour');
    expect(ok.data.header.cta?.lighting).toBe('neon-light');

    // Defaults: none cuando nadie pide luz.
    const bare = parseDesignSpec(minimalDesignSpec);
    expect(bare.success).toBe(true);
    if (bare.success) expect(bare.data.sections[0]?.lighting).toBe('none');

    // Preset desconocido → rechazado.
    const bad = parseDesignSpec({
      ...cloneMinimal(),
      sections: [{ id: 's-x', lighting: 'stage-light', rows: [] }],
    });
    expect(bad.success).toBe(false);
  });

  it('acepta minHeight screen y rechaza alturas desconocidas', () => {
    const rows = [
      {
        id: 'fila',
        columns: [{ id: 'col', components: [{ type: 'heading', id: 'h', text: 'Hola' }] }],
      },
    ];

    const ok = parseDesignSpec({
      ...minimalDesignSpec,
      sections: [{ id: 's-hero', minHeight: 'screen', parallax: true, rows }],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.sections[0]?.minHeight).toBe('screen');
      expect(ok.data.sections[0]?.parallax).toBe(true);
    }

    const bad = parseDesignSpec({
      ...minimalDesignSpec,
      sections: [{ id: 's-hero', minHeight: 'gigante', rows }],
    });
    expect(bad.success).toBe(false);
  });

  it('aplica defaults a los botones anidados', () => {
    const result = parseDesignSpec(exampleDesignSpec);

    expect(result.success).toBe(true);
    if (!result.success) return;

    const pricing = result.data.sections.find((section) => section.id === 'precios');
    const card = pricing?.rows[0]?.columns[0]?.components[0];
    expect(card?.type).toBe('pricingCard');
    if (card?.type !== 'pricingCard' || !card.cta) throw new Error('pricingCard sin cta');

    expect(card.cta.href).toBe('#');
    expect(card.cta.size).toBe('md');
    expect(card.cta.newTab).toBe(false);
    expect(card.highlighted).toBe(false);
    expect(card.currency).toBe('$');
  });

  it('rechaza una versión desconocida', () => {
    const result = parseDesignSpec({ ...minimalDesignSpec, version: 2 });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors[0]).toContain('version');
  });

  it('rechaza colores que no son hex y señala la ruta', () => {
    const invalid = cloneMinimal();
    invalid.theme.palette.primary = 'rojo';

    const result = parseDesignSpec(invalid);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors[0]).toContain('theme.palette.primary');
  });

  it('rechaza componentes de tipo desconocido', () => {
    const invalid = cloneMinimal();
    const first = invalid.sections[0]?.rows[0]?.columns[0]?.components[0];
    if (first) (first as { type: string }).type = 'holograma';

    const result = parseDesignSpec(invalid);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors[0]).toContain('components.0.type');
  });

  it('rechaza secciones vacías', () => {
    const result = parseDesignSpec({ ...minimalDesignSpec, sections: [] });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors[0]).toContain('sections');
  });

  it('rechaza spans fuera del rango 1-12', () => {
    const invalid = cloneMinimal();
    const column = invalid.sections[0]?.rows[0]?.columns[0];
    if (column) column.span = 13;

    const result = parseDesignSpec(invalid);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors[0]).toContain('columns.0.span');
  });

  it('detecta ids duplicados en todo el árbol', () => {
    const invalid = cloneExample();
    const features = invalid.sections.find((section) => section.id === 'servicios');
    const firstCard = features?.rows[0]?.columns[0]?.components[0];
    if (firstCard) firstCard.id = 'hero-titulo';

    const result = parseDesignSpec(invalid);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors.some((error) => error.includes('hero-titulo'))).toBe(true);
  });

  it('rechaza un documento basura sin lanzar excepción', () => {
    for (const input of [null, undefined, 42, 'texto', [], {}]) {
      const result = parseDesignSpec(input);
      expect(result.success).toBe(false);
    }
  });
});

describe('páginas (multi-página)', () => {
  /** Sección mínima con ids propios para no chocar con la portada. */
  function pageSection(prefix: string) {
    return {
      id: `seccion-${prefix}`,
      rows: [
        {
          id: `fila-${prefix}`,
          columns: [
            {
              id: `columna-${prefix}`,
              components: [{ type: 'heading', id: `titulo-${prefix}`, text: 'Hola' }],
            },
          ],
        },
      ],
    };
  }

  it('los diseños de una sola página siguen funcionando (pages = [])', () => {
    const result = parseDesignSpec(minimalDesignSpec);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.pages).toEqual([]);
  });

  it('acepta páginas extra con ruta propia', () => {
    const result = parseDesignSpec({
      ...cloneMinimal(),
      pages: [
        { id: 'pagina-tienda', name: 'Tienda', path: '/tienda', sections: [pageSection('t')] },
        {
          id: 'pagina-contacto',
          name: 'Contacto',
          path: '/contacto',
          sections: [pageSection('c')],
        },
      ],
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.pages).toHaveLength(2);
    expect(result.data.pages[1]?.path).toBe('/contacto');
  });

  it('rechaza rutas duplicadas', () => {
    const result = parseDesignSpec({
      ...cloneMinimal(),
      pages: [
        { id: 'pagina-x', name: 'X', path: '/x', sections: [pageSection('x1')] },
        { id: 'pagina-y', name: 'Y', path: '/x', sections: [pageSection('x2')] },
      ],
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors.some((error) => error.includes('duplicada'))).toBe(true);
  });

  it('reserva "/" para la portada', () => {
    const result = parseDesignSpec({
      ...cloneMinimal(),
      pages: [{ id: 'pagina-casa', name: 'Casa', path: '/', sections: [pageSection('casa')] }],
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors.some((error) => error.includes('portada'))).toBe(true);
  });

  it('rechaza rutas que no empiezan por / o traen fragmentos', () => {
    for (const path of ['tienda', '#tienda', '/tienda#novedades', '/Tienda_otros']) {
      const result = parseDesignSpec({
        ...cloneMinimal(),
        pages: [{ id: 'pagina-mala', name: 'Mala', path, sections: [pageSection('m')] }],
      });
      expect(result.success, path).toBe(false);
    }
  });

  it('detecta ids duplicados entre la portada y las páginas', () => {
    const result = parseDesignSpec({
      ...cloneMinimal(),
      pages: [
        {
          id: 'pagina-x',
          name: 'X',
          path: '/x',
          // Reutiliza el id de la primera sección de la portada.
          sections: [{ ...minimalDesignSpec.sections[0]! }],
        },
      ],
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors.some((error) => error.includes('seccion-principal'))).toBe(true);
  });
});

describe('footer: filas de columnas (migración del formato antiguo)', () => {
  it('acepta la barra legal con sus enlaces', () => {
    const result = parseDesignSpec({
      ...minimalDesignSpec,
      footer: {
        legal: [
          { label: 'Aviso legal', href: '#aviso' },
          { label: 'Privacidad', href: '#privacidad' },
        ],
      },
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.legal.map((link) => link.label)).toEqual([
      'Aviso legal',
      'Privacidad',
    ]);

    // Más de6 enlaces legales: fuera de límite.
    const tooMany = parseDesignSpec({
      ...minimalDesignSpec,
      footer: {
        legal: Array.from({ length: 7 }, (_, index) => ({
          label: `Link ${index}`,
          href: '#x',
        })),
      },
    });
    expect(tooMany.success).toBe(false);
  });

  it('el formato antiguo (columns) se convierte en una fila implícita', () => {
    const result = parseDesignSpec({
      ...minimalDesignSpec,
      footer: {
        columns: [
          { id: 'col-uno', title: 'Uno', links: [{ label: 'Ir', href: '#ir' }] },
          { id: 'col-dos', title: 'Dos', links: [] },
        ],
      },
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.rows).toHaveLength(1);
    expect(result.data.footer.rows[0]?.columns.map((column) => column.title)).toEqual([
      'Uno',
      'Dos',
    ]);
    expect('columns' in result.data.footer).toBe(false);
  });

  it('rows explícitas se conservan tal cual (varias filas)', () => {
    const result = parseDesignSpec({
      ...minimalDesignSpec,
      footer: {
        rows: [
          { columns: [{ id: 'a1', title: 'A', links: [] }] },
          { columns: [{ id: 'b1', title: 'B', links: [] }] },
        ],
      },
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.rows).toHaveLength(2);
    expect(result.data.footer.rows[1]?.columns[0]?.title).toBe('B');
  });

  it('si hay columns Y rows, gana rows (el legacy no pisa)', () => {
    const result = parseDesignSpec({
      ...minimalDesignSpec,
      footer: {
        columns: [{ id: 'legacy', title: 'Legacy', links: [] }],
        rows: [{ columns: [{ id: 'nuevo', title: 'Nuevo', links: [] }] }],
      },
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.rows).toHaveLength(1);
    expect(result.data.footer.rows[0]?.columns[0]?.title).toBe('Nuevo');
  });

  it('el DEFAULT_FOOTER entra como una fila con sus columnas', () => {
    const result = parseDesignSpec(minimalDesignSpec);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.rows).toHaveLength(1);
    expect(result.data.footer.rows[0]?.columns).toHaveLength(2);
  });

  it('un footer sin columnas sale con cero filas', () => {
    const result = parseDesignSpec({ ...minimalDesignSpec, footer: { columns: [] } });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.footer.rows).toEqual([]);
  });
});

describe('collectIds', () => {
  it('recorre arrays y objetos anidados', () => {
    expect(collectIds({ id: 'a', nested: { id: 'b' }, list: [{ id: 'c' }] })).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('ignora los valores que no son ids', () => {
    expect(collectIds({ name: 'sin-id', nested: { label: 'tampoco' } })).toEqual([]);
  });
});

describe('findDuplicateIds', () => {
  it('devuelve los ids repetidos ordenados', () => {
    const spec = { a: { id: 'y' }, b: [{ id: 'x' }, { id: 'y' }], c: { id: 'x' } };
    expect(findDuplicateIds(spec)).toEqual(['x', 'y']);
  });

  it('devuelve una lista vacía sin duplicados', () => {
    expect(findDuplicateIds({ a: { id: 'x' }, b: { id: 'y' } })).toEqual([]);
  });
});

describe('header layout mega', () => {
  it('parsea el layout mega y sus submenús', () => {
    const result = parseDesignSpec({
      ...minimalDesignSpec,
      header: {
        layout: 'mega',
        items: [
          {
            id: 'nav-servicios',
            label: 'Servicios',
            href: '#servicios',
            children: [{ id: 'nav-web', label: 'Diseño web', href: '#web' }],
          },
        ],
      },
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.header.layout).toBe('mega');
    expect(result.data.header.items[0]?.children).toHaveLength(1);
  });

  it('rechaza un layout desconocido', () => {
    const result = parseDesignSpec({ ...minimalDesignSpec, header: { layout: 'holograma' } });
    expect(result.success).toBe(false);
  });
});
