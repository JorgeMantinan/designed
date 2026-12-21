import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import { exampleDesignSpec, minimalDesignSpec } from '@designed/schema/fixtures';

import { DesignRenderer } from './DesignRenderer';
import { SpecRenderer } from './renderer';
import { mustParse } from './test-helpers';

const exampleSpec = mustParse(exampleDesignSpec);
const minimalSpec = mustParse(minimalDesignSpec);

/** Flattens every component in the example design. */
const exampleComponents = exampleSpec.sections.flatMap((section) =>
  section.rows.flatMap((row) => row.columns.flatMap((column) => column.components)),
);

describe('SpecRenderer', () => {
  it('el diseño de ejemplo cubre los15 tipos del catálogo', () => {
    const types = new Set(exampleComponents.map((component) => component.type));

    expect(exampleComponents.length).toBeGreaterThanOrEqual(15);
    expect(types.size).toBe(15);
  });

  it('renderiza los15 tipos sin excepciones', () => {
    for (const spec of exampleComponents) {
      const html = renderToStaticMarkup(<SpecRenderer spec={spec} />);
      expect(html.length, spec.type).toBeGreaterThan(0);
    }
  });

  it('devuelve null con un tipo desconocido', () => {
    const html = renderToStaticMarkup(
      <SpecRenderer spec={{ type: 'holograma', id: 'x' } as never} />,
    );
    expect(html).toBe('');
  });
});

describe('SpecRenderer: catálogo ampliado (19 primitivas nuevas)', () => {
  const newSamples = [
    { type: 'progressBar', id: 'n-progreso', label: 'Completado', value: 72 },
    { type: 'callout', id: 'n-aviso', tone: 'info', text: 'Mensaje de ejemplo.' },
    { type: 'rating', id: 'n-estrellas', value: 4, label: '120 reseñas' },
    { type: 'figure', id: 'n-figura', src: 'https://example.com/f.jpg', caption: 'Pie de foto' },
    {
      type: 'productCard',
      id: 'n-producto',
      image: 'https://example.com/p.jpg',
      name: 'Zapatillas',
      price: '59',
      badge: 'Nuevo',
    },
    {
      type: 'teamMemberCard',
      id: 'n-equipo',
      avatar: 'https://example.com/a.jpg',
      name: 'Ana Pérez',
      role: 'Diseño',
      social: [{ platform: 'github', href: 'https://github.com/ana' }],
    },
    {
      type: 'blogPostCard',
      id: 'n-post',
      image: 'https://example.com/b.jpg',
      date: '12 dic 2026',
      title: 'Título del artículo',
      href: '#',
    },
    { type: 'marquee', id: 'n-marquesina', text: 'Envío gratis · Devoluciones' },
    { type: 'avatar', id: 'n-avatar', src: 'https://example.com/av.jpg', name: 'Ana' },
    {
      type: 'imageCard',
      id: 'n-image-card',
      image: 'https://example.com/ic.jpg',
      title: 'Tarjeta',
    },
    { type: 'steps', id: 'n-pasos', items: [{ title: 'Paso uno', text: 'Detalle.' }] },
    { type: 'video', id: 'n-video', src: 'https://example.com/v.mp4' },
    {
      type: 'masonry',
      id: 'n-masonry',
      images: [{ src: 'https://example.com/m1.jpg', alt: 'Foto' }],
    },
    {
      type: 'flipCard',
      id: 'n-flip',
      frontTitle: 'Anverso',
      backText: 'Dorso de la tarjeta.',
    },
    {
      type: 'tabs',
      id: 'n-tabs',
      items: [
        { label: 'Pestaña A', text: 'Contenido de la primera.' },
        { label: 'Pestaña B', text: 'Contenido de la segunda.' },
      ],
    },
    {
      type: 'hoverRevealCard',
      id: 'n-reveal',
      image: 'https://example.com/reveal.jpg',
      title: 'Se revela al pasar',
      text: 'Texto oculto debajo de la imagen.',
    },
    {
      type: 'breadcrumbs',
      id: 'n-crumb',
      items: [
        { label: 'Inicio', href: '/' },
        { label: 'Página actual', href: '#' },
      ],
    },
    {
      type: 'cardCarousel',
      id: 'n-card-carousel',
      items: [
        {
          type: 'testimonialCard',
          id: 'n-slide-1',
          quote: 'Primera opinión del carrusel.',
          author: 'Ana',
        },
      ],
    },
    { type: 'searchBar', id: 'n-search' },
  ] as const;

  it.each(newSamples)('renderiza $type sin excepciones', (sample) => {
    const html = renderToStaticMarkup(<SpecRenderer spec={sample as never} />);
    expect(html.length, sample.type).toBeGreaterThan(0);
  });

  it('la barra de progreso lleva su valor accesible', () => {
    const html = renderToStaticMarkup(
      <SpecRenderer
        spec={{ type: 'progressBar', id: 'n-progreso-2', label: 'Curso', value: 40 } as never}
      />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="40"');
    expect(html).toContain('width:40%');
  });

  it('la valoración expone las estrellas con aria-label', () => {
    const html = renderToStaticMarkup(
      <SpecRenderer spec={{ type: 'rating', id: 'n-estrellas-2', value: 4 } as never} />,
    );
    expect(html).toContain('aria-label="4 de 5 estrellas"');
    expect(html).toContain('★★★★☆');
  });
});

describe('DesignRenderer', () => {
  const html = renderToStaticMarkup(<DesignRenderer spec={exampleSpec} />);

  it('renderiza la página completa: header + secciones + footer', () => {
    expect(html).toContain('dsg-root');
    expect((html.match(/<section/g) ?? []).length).toBe(8);
    expect(html).toContain('<header');
    expect(html).toContain('<footer');
    expect(html).toContain('<main');
  });

  it('inyecta el tema como CSS custom properties', () => {
    expect(html).toContain('--color-primary');
    expect(html).toContain('#6C5CE7');
    expect(html).toContain('--container-max');
    expect(html).toContain('--space-section-y');
  });

  it('renderiza el contenido del ejemplo (Nébula Studio)', () => {
    expect(html).toContain('Nébula Studio');
    expect(html).toContain('Diseña tu web sin límites');
    expect(html).toContain('data-layout="angled"');
    expect(html).toContain('data-effect="spotlight"');
    expect(html).toContain('© 2026 Nébula Studio');
  });

  it('renderiza overlays y carrusel del ejemplo', () => {
    expect(html).toContain('dsg-overlay--to-bottom-right');
    expect(html).toContain('aria-roledescription="carrusel"');
    expect(html).toContain('Diapositiva siguiente');
  });

  it('renderiza el spec mínimo con defaults', () => {
    const minimalHtml = renderToStaticMarkup(<DesignRenderer spec={minimalSpec} />);

    expect(minimalHtml).toContain('Hola, mundo');
    expect(minimalHtml).toContain('data-layout="top"');
    expect(minimalHtml).toContain('--color-primary');
  });

  it('aplica el preset de estilo visual como data-style en la raíz', () => {
    const styled = mustParse({
      ...exampleDesignSpec,
      theme: { ...exampleDesignSpec.theme, style: 'cyberpunk' },
    });
    const styledHtml = renderToStaticMarkup(<DesignRenderer spec={styled} />);

    expect(styledHtml).toContain('data-style="cyberpunk"');
    // El estilo limpio no ensucia el HTML con el atributo.
    expect(html).not.toContain('data-style=');
  });
});

describe('DesignRenderer i18n (contenido por idioma)', () => {
  it('con meta.lang="en" renderiza los textos de translations', () => {
    const spec: typeof exampleSpec = {
      ...exampleSpec,
      meta: { ...exampleSpec.meta, lang: 'en' as const, baseLang: 'es' as const },
      translations: {
        en: {
          'hero-titulo': { text: 'Design without limits' },
          header: { 'brand.name': 'Nebula Studio EN' },
        },
      },
    };

    const translated = renderToStaticMarkup(<DesignRenderer spec={spec} />);
    expect(translated).toContain('Design without limits');
    expect(translated).toContain('Nebula Studio EN');
    expect(translated).not.toContain('Diseña tu web sin límites');
    // Los textos internos (menú) siguen el idioma del sitio.
    expect(translated).toContain('aria-label="Open menu"');
  });

  it('sin traducciones, el idioma ajeno conserva el contenido base', () => {
    const spec = { ...exampleSpec, meta: { ...exampleSpec.meta, lang: 'en' as const } };
    const html = renderToStaticMarkup(<DesignRenderer spec={spec} />);

    expect(html).toContain('Diseña tu web sin límites');
    expect(html).not.toContain('Design without limits');
  });
});
