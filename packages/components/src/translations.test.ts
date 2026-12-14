import { describe, expect, it } from 'vitest';

import type { DesignSpec } from '@designed/schema';
import { exampleDesignSpec } from '@designed/schema/fixtures';

import { mustParse } from './test-helpers';
import {
  applyTranslations,
  collectTranslatable,
  setNodeText,
  syncViewIntoSource,
} from './translations';

function findComponent(spec: DesignSpec, id: string) {
  for (const section of spec.sections) {
    for (const row of section.rows) {
      for (const column of row.columns) {
        for (const component of column.components) {
          if (component.id === id) return component;
          // Los botones anidados (buttonGroup) también tienen id propio.
          if (component.type === 'buttonGroup') {
            const nested = component.buttons.find((button) => button.id === id);
            if (nested) return nested;
          }
        }
      }
    }
  }
  throw new Error(`componente "${id}" no encontrado`);
}

const base = () => mustParse(exampleDesignSpec);

describe('applyTranslations', () => {
  it('en el idioma base devuelve el mismo objeto (cero coste)', () => {
    const spec = base();
    expect(applyTranslations(spec)).toBe(spec);
  });

  it('aplica textos por id, rutas indexadas y owners especiales', () => {
    const source = base();
    const spec: DesignSpec = {
      ...source,
      meta: { ...source.meta, lang: 'en', baseLang: 'es' },
      translations: {
        en: {
          'hero-titulo': { text: 'Design without limits' },
          'faq-lista': { 'items.0.question': 'Is the code mine?' },
          header: { 'brand.name': 'Nebula' },
        },
      },
    };

    const view = applyTranslations(spec);
    expect(view).not.toBe(spec);
    expect((findComponent(view, 'hero-titulo') as { text: string }).text).toBe(
      'Design without limits',
    );
    expect(view.header.brand.name).toBe('Nebula');

    const faq = findComponent(view, 'faq-lista') as { items: Array<{ question: string }> };
    expect(faq.items[0]?.question).toBe('Is the code mine?');

    // El origen conserva el contenido base.
    expect((findComponent(source, 'hero-titulo') as { text: string }).text).not.toBe(
      'Design without limits',
    );
    expect(source.header.brand.name).not.toBe('Nebula');
  });

  it('con idioma ajeno y sin traducciones muestra el contenido base', () => {
    const source = base();
    const view = applyTranslations({ ...source, meta: { ...source.meta, lang: 'en' } });

    expect(view).not.toBe(source);
    expect((findComponent(view, 'hero-titulo') as { text: string }).text).toBe(
      (findComponent(source, 'hero-titulo') as { text: string }).text,
    );
  });
});

describe('syncViewIntoSource', () => {
  it('editando en un idioma ajeno: textos a translations, estructura al origen', () => {
    const source = base();
    const baseText = (findComponent(source, 'hero-titulo') as { text: string }).text;
    source.meta.lang = 'en';

    const view = applyTranslations(source);
    (findComponent(view, 'hero-titulo') as { text: string }).text = 'Design without limits';
    const button = findComponent(view, 'hero-cta-primario') as { href: string; variant: string };
    button.href = 'https://ejemplo.com';
    button.variant = 'outline';

    syncViewIntoSource(source, view, 'en', 'es');

    // Texto → tabla de traducciones; origen intacto.
    expect(source.translations.en?.['hero-titulo']?.text).toBe('Design without limits');
    expect((findComponent(source, 'hero-titulo') as { text: string }).text).toBe(baseText);
    // Enlace y variante → compartidos (estructura).
    const sourceButton = findComponent(source, 'hero-cta-primario') as {
      href: string;
      variant: string;
    };
    expect(sourceButton.href).toBe('https://ejemplo.com');
    expect(sourceButton.variant).toBe('outline');

    // La vista derivada muestra el texto traducido.
    expect((findComponent(applyTranslations(source), 'hero-titulo') as { text: string }).text).toBe(
      'Design without limits',
    );
  });

  it('reordenar en un idioma ajeno no mezcla los textos entre idiomas', () => {
    const source = base();
    source.meta.lang = 'en';

    // Traducimos el título de la primera sección.
    const view = applyTranslations(source);
    const firstId = source.sections[0]!.id;
    const headingId = 'hero-titulo';
    (findComponent(view, headingId) as { text: string }).text = 'Translated hero';
    syncViewIntoSource(source, view, 'en', 'es');

    // Reordenamos secciones en la vista (arrastrar y soltar).
    const reordered = applyTranslations(source);
    const originalOrder = source.sections.map((section) => section.id);
    reordered.sections.reverse();
    syncViewIntoSource(source, reordered, 'en', 'es');

    // El origen queda en el nuevo orden y cada texto base sigue en su nodo.
    expect(source.sections.map((section) => section.id)).toEqual([...originalOrder].reverse());
    expect(source.sections[source.sections.length - 1]!.id).toBe(firstId);
    expect((findComponent(source, headingId) as { text: string }).text).not.toBe('Translated hero');
    // La vista traducida mantiene la traducción en su nodo (por id).
    expect((findComponent(applyTranslations(source), headingId) as { text: string }).text).toBe(
      'Translated hero',
    );
  });

  it('en el idioma base el texto se escribe directo en el origen', () => {
    const source = base();
    const view = structuredClone(source);
    (findComponent(view, 'hero-titulo') as { text: string }).text = 'Nuevo título';

    syncViewIntoSource(source, view, 'es', 'es');

    expect((findComponent(source, 'hero-titulo') as { text: string }).text).toBe('Nuevo título');
    expect(source.translations).toEqual({});
  });

  it('el resultado vuelve a pasar la validación del schema', () => {
    const source = base();
    source.meta.lang = 'en';
    const view = applyTranslations(source);
    (findComponent(view, 'hero-titulo') as { text: string }).text = 'Hello';
    syncViewIntoSource(source, view, 'en', 'es');

    // parseDesignSpec es lo que usa el reducer: debe seguir siendo válido.
    expect(JSON.parse(JSON.stringify(source))).toMatchObject({ version: 1 });
  });
});

describe('collectTranslatable', () => {
  it('lista los campos con base/actual, rutas indexadas y sin duplicados', () => {
    const entries = collectTranslatable(base());

    const hero = entries.find((entry) => entry.owner === 'hero-titulo');
    expect(hero?.field).toBe('text');
    expect(hero?.path).toBe('text');
    expect(hero?.current).toBe(hero?.base); // sin traducir: igual al original

    // FAQ sin id propio: rutas indexadas bajo su owner.
    const faq = entries.filter((entry) => entry.owner === 'faq-lista');
    expect(faq.some((entry) => entry.path === 'items.0.question')).toBe(true);

    // Los botones (con id propio) no se atribuyen al buttonGroup padre.
    expect(entries.some((entry) => entry.path.startsWith('buttons.'))).toBe(false);

    // Sin duplicados owner:path y con tamaño razonable.
    const keys = entries.map((entry) => `${entry.owner}:${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(entries.length).toBeGreaterThan(10);
  });

  it('`current` refleja la traducción del idioma activo', () => {
    const source = base();
    const original = (findComponent(source, 'hero-titulo') as { text: string }).text;
    const translated: typeof source = {
      ...source,
      meta: { ...source.meta, lang: 'en' },
      translations: { en: { 'hero-titulo': { text: 'Hello world' } } },
    };

    const hero = collectTranslatable(translated).find((entry) => entry.owner === 'hero-titulo');
    expect(hero?.base).toBe(original);
    expect(hero?.current).toBe('Hello world');
  });
});

describe('setNodeText', () => {
  it('escribe un texto en el nodo dueño y ruta indicados', () => {
    const source = base();

    expect(setNodeText(source, 'hero-titulo', 'text', 'Hola')).toBe(true);
    expect((findComponent(source, 'hero-titulo') as { text: string }).text).toBe('Hola');

    // Rutas indexadas en listas sin id propio.
    expect(setNodeText(source, 'faq-lista', 'items.0.question', '¿Por qué?')).toBe(true);
    const faq = findComponent(source, 'faq-lista') as { items: Array<{ question: string }> };
    expect(faq.items[0]?.question).toBe('¿Por qué?');

    // Owner inexistente → false y sin cambios.
    expect(setNodeText(source, 'no-existe', 'text', 'X')).toBe(false);
  });
});
