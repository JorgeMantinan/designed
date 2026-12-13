import { describe, expect, it } from 'vitest';

import { PALETTES } from '@designed/palettes';
import { parseDesignSpec } from '@designed/schema';

import { builderReducer, createInitialState } from './store-core';
import type { BuilderState } from './store-core';

import { buildBlankDesign, buildTemplate, TEMPLATES } from './templates';

const spec = buildTemplate('landing-clasica', PALETTES[0]!);

/** Diseño con una página extra válida (ids propios, no chocan con la portada). */
const multiPageSpec = (() => {
  const result = parseDesignSpec({
    ...spec,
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

describe('templates', () => {
  it('las12 plantillas generan specs válidos con cualquier paleta', () => {
    expect(TEMPLATES).toHaveLength(12);

    const palettes = [PALETTES[0]!, PALETTES.find((item) => item.id === 'onix')!];

    for (const template of TEMPLATES) {
      for (const palette of palettes) {
        const built = buildTemplate(template.id, palette);
        expect(built.version, template.id).toBe(1);
        expect(built.sections.length, template.id).toBeGreaterThan(0);
        expect(built.theme.palette.primary).toBe(palette.colors.primary);
      }
    }
  });

  it('lanza con plantillas desconocidas', () => {
    expect(() => buildTemplate('no-existe', PALETTES[0]!)).toThrow('desconocida');
  });

  it('el diseño en blanco es válido', () => {
    const blank = buildBlankDesign();
    expect(blank.sections).toHaveLength(1);
    expect(blank.meta.name).toBe('Mi web');
  });

  it('cada plantilla tiene tags y descripción', () => {
    for (const template of TEMPLATES) {
      expect(template.tags.length, template.id).toBeGreaterThan(0);
      expect(template.description.length, template.id).toBeGreaterThan(10);
    }
  });
});

describe('builderReducer', () => {
  let state: BuilderState;

  it('update guarda en el historial y valida', () => {
    state = createInitialState(spec);

    const next = builderReducer(state, {
      type: 'update',
      mutate: (draft) => {
        draft.meta.name = 'Cambiado';
      },
    });

    expect(next.spec.meta.name).toBe('Cambiado');
    expect(next.past).toHaveLength(1);
    expect(next.future).toHaveLength(0);
    expect(state.spec.meta.name).toBe('Landing clásica');
  });

  it('rechaza mutaciones que invalidan el spec', () => {
    state = createInitialState(spec);

    const next = builderReducer(state, {
      type: 'update',
      mutate: (draft) => {
        draft.version = 99 as unknown as 1;
      },
    });

    expect(next).toBe(state);
    expect(next.past).toHaveLength(0);
  });

  it('undo/redo recorren el historial', () => {
    state = createInitialState(spec);
    const step1 = builderReducer(state, {
      type: 'update',
      mutate: (draft) => void (draft.meta.name = 'Uno'),
    });
    const step2 = builderReducer(step1, {
      type: 'update',
      mutate: (draft) => void (draft.meta.name = 'Dos'),
    });
    expect(step2.spec.meta.name).toBe('Dos');

    const undone = builderReducer(step2, { type: 'undo' });
    expect(undone.spec.meta.name).toBe('Uno');

    const redone = builderReducer(undone, { type: 'redo' });
    expect(redone.spec.meta.name).toBe('Dos');

    const undoneTwice = builderReducer(builderReducer(step2, { type: 'undo' }), { type: 'undo' });
    expect(undoneTwice.spec.meta.name).toBe('Landing clásica');
  });

  it('undo sin historial no cambia nada', () => {
    state = createInitialState(spec);
    expect(builderReducer(state, { type: 'undo' })).toBe(state);
    expect(builderReducer(state, { type: 'redo' })).toBe(state);
  });

  it('update limpia el futuro (rama nueva)', () => {
    state = createInitialState(spec);
    const step1 = builderReducer(state, {
      type: 'update',
      mutate: (draft) => void (draft.meta.name = 'Uno'),
    });
    const undone = builderReducer(step1, { type: 'undo' });
    const branched = builderReducer(undone, {
      type: 'update',
      mutate: (draft) => void (draft.meta.name = 'Otra rama'),
    });

    expect(branched.future).toHaveLength(0);
    expect(branched.spec.meta.name).toBe('Otra rama');
  });

  it('las entradas del historial llevan etiqueta y el salto funciona', () => {
    state = createInitialState(spec);
    const step1 = builderReducer(state, {
      type: 'update',
      label: 'Añadir sección',
      mutate: (draft) => void (draft.meta.name = 'Uno'),
    });
    const step2 = builderReducer(step1, {
      type: 'update',
      label: 'Sección',
      mutate: (draft) => void (draft.meta.name = 'Dos'),
    });

    // Etiqueta del paso actual + etiquetas de los pasos anteriores.
    expect(step2.label).toBe('Sección');
    expect(step2.past.map((entry) => entry.label)).toEqual(['Estado inicial', 'Añadir sección']);
    // Sin etiqueta explícita se usa un genérico.
    const generic = builderReducer(step2, {
      type: 'update',
      mutate: (draft) => void (draft.meta.name = 'Tres'),
    });
    expect(generic.label).toBe('Cambio');

    // Salto al principio (índice0): estado inicial, sin pasos previos y con
    // la rama futura conservada (los pasos deshechos siguen en el panel).
    const jumped = builderReducer(step2, { type: 'jump', index: 0 });
    expect(jumped.spec.meta.name).toBe('Landing clásica');
    expect(jumped.label).toBe('Estado inicial');
    expect(jumped.past).toHaveLength(0);
    expect(jumped.future).toHaveLength(2);

    // Salto al final: recupera el último estado y su etiqueta.
    const back = builderReducer(jumped, { type: 'jump', index: 2 });
    expect(back.spec.meta.name).toBe('Dos');
    expect(back.label).toBe('Sección');
    expect(back.future).toHaveLength(0);

    // �ndices fuera de rango se recortan (no-op hacia atrás).
    expect(builderReducer(step2, { type: 'jump', index: 99 })).toBe(step2);
    expect(builderReducer(step2, { type: 'jump', index: -5 })).not.toBe(step2);
  });

  it('select y replay actualizan sin tocar el spec', () => {
    state = createInitialState(spec);
    const selected = builderReducer(state, {
      type: 'select',
      selection: { kind: 'section', id: 'hero' },
    });
    expect(selected.selection).toEqual({ kind: 'section', id: 'hero' });
    expect(selected.spec).toBe(state.spec);

    const replayed = builderReducer(selected, { type: 'replay' });
    expect(replayed.previewKey).toBe(1);
  });
});

describe('multi-página (store)', () => {
  it('arranca en la portada con la página activa vacía', () => {
    const state = createInitialState(multiPageSpec);
    expect(state.activePageId).toBeNull();
    expect(state.selection).toEqual({ kind: 'global' });
  });

  it('cambia de página y resetea la selección', () => {
    const initial = createInitialState(multiPageSpec);
    const withSelection = builderReducer(initial, {
      type: 'select',
      selection: { kind: 'section', id: 'hero' },
    });
    const onPage = builderReducer(withSelection, { type: 'page', pageId: 'pagina-tienda' });

    expect(onPage.activePageId).toBe('pagina-tienda');
    expect(onPage.selection).toEqual({ kind: 'page', id: 'pagina-tienda' });

    const backHome = builderReducer(onPage, { type: 'page', pageId: null });
    expect(backHome.activePageId).toBeNull();
    expect(backHome.selection).toEqual({ kind: 'global' });
  });

  it('vuelve a la portada si la página activa se elimina', () => {
    let state = builderReducer(createInitialState(multiPageSpec), {
      type: 'page',
      pageId: 'pagina-tienda',
    });
    state = builderReducer(state, {
      type: 'update',
      mutate: (draft) => {
        draft.pages = [];
      },
    });

    expect(state.spec.pages).toHaveLength(0);
    expect(state.activePageId).toBeNull();
  });

  it('permite añadir páginas nuevas (y las re-valida)', () => {
    const state = builderReducer(createInitialState(multiPageSpec), {
      type: 'update',
      mutate: (draft) => {
        draft.pages.push({
          id: 'pagina-blog',
          name: 'Blog',
          path: '/blog',
          sections: [
            {
              id: 'seccion-blog',
              rows: [
                {
                  id: 'fila-blog',
                  columns: [
                    {
                      id: 'columna-blog',
                      components: [{ type: 'heading', id: 'titulo-blog', text: 'Blog' }],
                    },
                  ],
                },
              ],
            },
          ],
        } as (typeof draft.pages)[number]);
      },
    });

    expect(state.spec.pages).toHaveLength(2);
    expect(state.spec.pages[1]?.path).toBe('/blog');
  });

  it('rechaza en silencio una página con ruta duplicada', () => {
    const before = createInitialState(multiPageSpec);
    const after = builderReducer(before, {
      type: 'update',
      mutate: (draft) => {
        draft.pages.push({
          id: 'pagina-duplicada',
          name: 'Otra',
          path: '/tienda',
          sections: [
            {
              id: 'seccion-duplicada',
              rows: [
                {
                  id: 'fila-duplicada',
                  columns: [
                    {
                      id: 'columna-duplicada',
                      components: [{ type: 'heading', id: 'titulo-duplicada', text: 'X' }],
                    },
                  ],
                },
              ],
            },
          ],
        } as (typeof draft.pages)[number]);
      },
    });

    expect(after).toBe(before);
    expect(after.spec.pages).toHaveLength(1);
  });
});

describe('i18n en el store (contenido por idioma)', () => {
  /** Primer heading del template de prueba (texto editable de ejemplo). */
  const heading = (state: BuilderState): { id: string; text: string } => {
    for (const section of state.spec.sections) {
      for (const row of section.rows) {
        for (const column of row.columns) {
          for (const component of column.components) {
            if (component.type === 'heading' && 'text' in component) {
              return { id: component.id, text: component.text };
            }
          }
        }
      }
    }
    throw new Error('el template de prueba no tiene heading');
  };

  /** Igual que `heading` pero sobre un spec concreto (origen o vista). */
  const headingText = (state: BuilderState, id: string): string => {
    for (const section of state.spec.sections) {
      for (const row of section.rows) {
        for (const column of row.columns) {
          for (const component of column.components) {
            if (component.id === id && 'text' in component) return component.text as string;
          }
        }
      }
    }
    throw new Error(`heading "${id}" no encontrado`);
  };

  const sourceHeadingText = (state: BuilderState, id: string): string => {
    for (const section of state.source.sections) {
      for (const row of section.rows) {
        for (const column of row.columns) {
          for (const component of column.components) {
            if (component.id === id && 'text' in component) return component.text as string;
          }
        }
      }
    }
    throw new Error(`heading "${id}" no encontrado en el origen`);
  };

  const setLang = (state: BuilderState, lang: 'es' | 'en'): BuilderState =>
    builderReducer(state, {
      type: 'update',
      label: 'Idioma',
      mutate: (draft) => void (draft.meta.lang = lang),
    });

  it('editar en inglés guarda la traducción y el original queda intacto', () => {
    const initial = createInitialState(spec);
    const original = heading(initial).text;

    let state = setLang(initial, 'en');
    expect(state.spec.meta.lang).toBe('en');
    expect(state.source.meta.lang).toBe('en');
    expect(state.source.meta.baseLang).toBe('es');

    const target = heading(state);
    const translated = 'Hello, wonderful world';
    state = builderReducer(state, {
      type: 'update',
      label: 'Componente',
      mutate: (draft) => {
        for (const section of draft.sections) {
          for (const row of section.rows) {
            for (const column of row.columns) {
              for (const component of column.components) {
                if (component.id === target.id && 'text' in component) {
                  component.text = translated;
                }
              }
            }
          }
        }
      },
    });

    // Traducción en la tabla; base intacta; vista traducida.
    expect(state.source.translations.en?.[target.id]?.text).toBe(translated);
    expect(sourceHeadingText(state, target.id)).toBe(original);
    expect(headingText(state, target.id)).toBe(translated);

    // Volver al español recupera el contenido original…
    state = setLang(state, 'es');
    expect(headingText(state, target.id)).toBe(original);

    // …y reentrar en inglés muestra la traducción.
    state = setLang(state, 'en');
    expect(headingText(state, target.id)).toBe(translated);
  });

  it('en un idioma ajeno la estructura y los colores se comparten', () => {
    let state = setLang(createInitialState(spec), 'en');

    state = builderReducer(state, {
      type: 'update',
      label: 'Ajustes del diseño',
      mutate: (draft) => {
        draft.theme.palette.primary = '#123456';
      },
    });

    expect(state.source.theme.palette.primary).toBe('#123456');
    expect(state.spec.theme.palette.primary).toBe('#123456');
    // Nada de traducciones por un cambio estructural.
    expect(state.source.translations.en ?? {}).toEqual({});
  });

  it('el historial guarda el origen: deshacer/restaurar no pierde traducciones', () => {
    const initial = createInitialState(spec);
    const original = heading(initial).text;
    const target = heading(initial);

    let state = setLang(initial, 'en');
    state = builderReducer(state, {
      type: 'update',
      label: 'Componente',
      mutate: (draft) => {
        for (const section of draft.sections) {
          for (const row of section.rows) {
            for (const column of row.columns) {
              for (const component of column.components) {
                if (component.id === target.id && 'text' in component) {
                  component.text = 'Traducido';
                }
              }
            }
          }
        }
      },
    });
    expect(state.source.translations.en?.[target.id]?.text).toBe('Traducido');

    // Deshacer la traducción…
    const undone = builderReducer(state, { type: 'undo' });
    expect(undone.source.translations.en ?? {}).toEqual({});
    expect(sourceHeadingText(undone, target.id)).toBe(original);

    // …y rehacerla la recupera.
    const redone = builderReducer(undone, { type: 'redo' });
    expect(redone.source.translations.en?.[target.id]?.text).toBe('Traducido');
    expect(headingText(redone, target.id)).toBe('Traducido');
  });
});
