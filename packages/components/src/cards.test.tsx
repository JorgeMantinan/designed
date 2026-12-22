import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import { Collage } from './cards/Collage';
import { ComparisonTable } from './cards/ComparisonTable';
import { HoverPreview } from './cards/HoverPreview';
import { SpiralGallery } from './cards/SpiralGallery';
import { FaqList } from './cards/FaqList';
import { FeatureCard } from './cards/FeatureCard';
import { FeatureList } from './cards/FeatureList';
import { LogoCloud } from './cards/LogoCloud';
import { PricingCard } from './cards/PricingCard';
import { Stat } from './cards/Stat';
import { TestimonialCard } from './cards/TestimonialCard';
import { TiltCard } from './cards/TiltCard';

describe('FeatureCard', () => {
  it('renderiza artículo, título y descripción', () => {
    const html = renderToStaticMarkup(
      <FeatureCard title="Plantillas" text="Filas y columnas listas." />,
    );

    expect(html).toContain('<article');
    expect(html).toContain('Plantillas');
    expect(html).toContain('Filas y columnas listas.');
  });

  it('hace toda la tarjeta clicable cuando hay href', () => {
    const html = renderToStaticMarkup(<FeatureCard title="Ver más" text="..." href="#servicios" />);

    expect(html).toContain('href="#servicios"');
    expect(html).toContain('aria-label="Ver más"');
  });
});

describe('ComparisonTable', () => {
  const plans = [
    { name: 'Básico', price: '0 €' },
    { name: 'Pro', price: '19 €/mes', highlight: true },
  ];
  const features = [
    { label: 'Proyectos', values: ['1', 'Ilimitados'] },
    { label: 'Exportación', values: ['✗', '✓'] },
  ];

  it('renderiza una tabla con los planes en las columnas', () => {
    const html = renderToStaticMarkup(<ComparisonTable plans={plans} features={features} />);

    expect(html).toContain('<table');
    expect(html).toContain('Comparativa de planes');
    expect(html).toContain('scope="col"');
    expect(html).toContain('scope="row"');
    expect(html).toContain('Proyectos');
    expect(html).toContain('Ilimitados');
  });

  it('marca el plan destacado y el tono de las celdas ✓/✗', () => {
    const html = renderToStaticMarkup(<ComparisonTable plans={plans} features={features} />);

    expect(html).toContain('headHighlight');
    expect(html).toContain('cellHighlight');
    expect(html).toContain('yes');
    expect(html).toContain('no');
  });

  it('rellena con un guion las celdas que faltan', () => {
    const html = renderToStaticMarkup(
      <ComparisonTable
        plans={[{ name: 'A' }, { name: 'B' }]}
        features={[{ label: 'Fila', values: ['✓'] }]}
      />,
    );

    expect(html).toContain('—');
  });
});

describe('TiltCard', () => {
  it('renderiza imagen, título, texto y el enlace estirado', () => {
    const html = renderToStaticMarkup(
      <TiltCard
        image="https://example.com/tilt.jpg"
        alt="Vista"
        title="Tarjeta inclinada"
        text="Gira hacia el puntero en 3D."
        href="#detalle"
      />,
    );

    expect(html).toContain('<article');
    expect(html).toContain('https://example.com/tilt.jpg');
    expect(html).toContain('Tarjeta inclinada');
    expect(html).toContain('aria-label="Tarjeta inclinada"');
    expect(html).toContain('href="#detalle"');
    // El giro vive en CSS con variables que solo llena el puntero.
    expect(html).not.toContain('--tilt-x');
  });

  it('renderiza sin imagen ni enlace sin explotar', () => {
    const html = renderToStaticMarkup(<TiltCard title="Solo texto" text="Descripción." />);

    expect(html).toContain('Solo texto');
    expect(html).not.toContain('<img');
  });
});

describe('Collage', () => {
  const images = [
    { src: 'https://example.com/1.jpg', alt: 'Recorte 1', rotation: -6, depth: 0.8 },
    { src: 'https://example.com/2.jpg', alt: 'Recorte 2', rotation: 5, depth: 0.5 },
    { src: 'https://example.com/3.jpg', alt: 'Recorte 3' },
  ];

  it('esparce las piezas con su rotación y profundidad propias', () => {
    const html = renderToStaticMarkup(<Collage images={images} />);

    expect(html).toContain('https://example.com/1.jpg');
    expect(html).toContain('https://example.com/3.jpg');
    expect(html).toContain('--rot:-6deg');
    expect(html).toContain('--depth:0.8');
    // La pieza sin rotación/profundidad usa los defaults.
    expect(html).toContain('--rot:0deg');
    expect(html).toContain('--depth:0.6');
    expect((html.match(/<figure/g) ?? []).length).toBe(3);
  });

  it('las piezas son lazy y con texto alternativo', () => {
    const html = renderToStaticMarkup(<Collage images={images} />);

    expect(html).toContain('loading="lazy"');
    expect(html).toContain('alt="Recorte 1"');
  });
});

describe('SpiralGallery', () => {
  it('esparce las piezas a lo largo de la espiral con su rotación', () => {
    const html = renderToStaticMarkup(
      <SpiralGallery
        images={[
          { src: 'https://example.com/1.jpg', alt: 'Uno' },
          { src: 'https://example.com/2.jpg', alt: 'Dos' },
          { src: 'https://example.com/3.jpg', alt: 'Tres' },
          { src: 'https://example.com/4.jpg', alt: 'Cuatro' },
        ]}
      />,
    );

    expect(html).toContain('https://example.com/4.jpg');
    expect((html.match(/<figure/g) ?? []).length).toBe(4);
    // Cada pieza lleva posición, rotación y profundidad propias.
    expect(html).toContain('left:');
    expect(html).toContain('--rot:');
    expect(html).toContain('--depth:');
    expect(html).toContain('alt="Uno"');
  });
});

describe('HoverPreview', () => {
  const items = [
    { label: 'Proyecto uno', href: '#uno', image: 'https://example.com/p1.jpg', hint: 'Branding' },
    { label: 'Proyecto dos', href: '#dos', image: 'https://example.com/p2.jpg' },
  ];

  it('renderiza la lista con sus enlaces y notas', () => {
    const html = renderToStaticMarkup(<HoverPreview items={items} />);

    expect(html).toContain('Proyecto uno');
    expect(html).toContain('href="#dos"');
    expect(html).toContain('Branding');
    expect((html.match(/<li/g) ?? []).length).toBe(2);
    // La caja flotante solo aparece con el ratón (estado activo).
    expect(html).not.toContain('data-active');
  });
});

describe('PricingCard', () => {
  it('renderiza plan, precio y todas las features', () => {
    const html = renderToStaticMarkup(
      <PricingCard
        planName="Pro"
        price="19"
        currency="€"
        period="/mes"
        features={['Ilimitado', 'Soporte', 'Hooks']}
      />,
    );

    expect(html).toContain('Pro');
    expect(html).toContain('€');
    expect(html).toContain('19');
    expect(html).toContain('/mes');
    expect((html.match(/<li/g) ?? []).length).toBe(3);
  });

  it('incluye el CTA cuando se define', () => {
    const html = renderToStaticMarkup(
      <PricingCard
        planName="Free"
        price="0"
        features={['1 diseño']}
        cta={{ id: 'cta', label: 'Empezar' }}
      />,
    );

    expect(html).toContain('Empezar');
  });
});

describe('TestimonialCard', () => {
  it('renderiza5 estrellas y la valoración', () => {
    const html = renderToStaticMarkup(
      <TestimonialCard quote="Genial" author="Ana Ruiz" rating={4} />,
    );

    expect((html.match(/<svg/g) ?? []).length).toBe(5);
    expect(html).toContain('4 de 5 estrellas');
  });

  it('usa iniciales cuando no hay avatar', () => {
    const html = renderToStaticMarkup(<TestimonialCard quote="Hola" author="Ana Ruiz" />);

    expect(html).toContain('AR');
    expect(html).not.toContain('<img');
  });

  it('renderiza el avatar cuando existe', () => {
    const html = renderToStaticMarkup(
      <TestimonialCard quote="Hola" author="Ana" avatarUrl="https://example.com/ana.jpg" />,
    );

    expect(html).toContain('https://example.com/ana.jpg');
  });
});

describe('Stat', () => {
  it('renderiza valor, sufijo y etiqueta', () => {
    const html = renderToStaticMarkup(<Stat value="99" suffix="%" label="Uptime" />);

    expect(html).toContain('>99<');
    expect(html).toContain('%');
    expect(html).toContain('Uptime');
  });
});

describe('FeatureList', () => {
  it('renderiza todos los items y las columnas como variable CSS', () => {
    const html = renderToStaticMarkup(
      <FeatureList
        columns={2}
        items={[
          { title: 'Uno', text: 'Detalle uno' },
          { title: 'Dos', text: 'Detalle dos' },
        ]}
      />,
    );

    expect((html.match(/<li/g) ?? []).length).toBe(2);
    expect(html).toContain('--feature-columns:2');
  });
});

describe('FaqList', () => {
  it('renderiza acordeón nativo details/summary', () => {
    const html = renderToStaticMarkup(
      <FaqList
        items={[
          { question: '¿Pregunta?', answer: 'Respuesta.' },
          { question: '¿Otra?', answer: 'Otra respuesta.' },
        ]}
      />,
    );

    expect((html.match(/<details/g) ?? []).length).toBe(2);
    expect((html.match(/<summary/g) ?? []).length).toBe(2);
    expect(html).toContain('Respuesta.');
  });
});

describe('LogoCloud', () => {
  it('renderiza un logo por entrada', () => {
    const html = renderToStaticMarkup(
      <LogoCloud
        logos={[
          { src: 'https://example.com/1.svg', alt: 'Uno' },
          { src: 'https://example.com/2.svg', alt: 'Dos' },
        ]}
      />,
    );

    expect((html.match(/<img/g) ?? []).length).toBe(2);
    expect(html).toContain('alt="Uno"');
  });
});
