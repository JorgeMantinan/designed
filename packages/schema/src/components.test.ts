import { describe, expect, it } from 'vitest';

import { componentSchema } from './components';

/** One valid sample per component type of the union. */
const validSamples = [
  { type: 'heading', id: 'c-titulo', text: 'Hola' },
  { type: 'text', id: 'c-texto', text: 'Un párrafo de ejemplo' },
  { type: 'buttonGroup', id: 'c-botones', buttons: [{ id: 'c-boton-1', label: 'Acción' }] },
  { type: 'badge', id: 'c-badge', label: 'Nuevo' },
  { type: 'image', id: 'c-imagen', src: 'https://example.com/imagen.jpg' },
  { type: 'featureCard', id: 'c-feature', title: 'Título', text: 'Descripción' },
  {
    type: 'pricingCard',
    id: 'c-precio',
    planName: 'Pro',
    price: '19',
    features: ['Función uno'],
  },
  { type: 'testimonialCard', id: 'c-testimonio', quote: '¡Genial!', author: 'Ana' },
  { type: 'stat', id: 'c-stat', value: '99%', label: 'Uptime' },
  { type: 'featureList', id: 'c-lista', items: [{ title: 'Uno', text: 'Detalle' }] },
  { type: 'faqList', id: 'c-faq', items: [{ question: '¿Pregunta?', answer: 'Respuesta.' }] },
  { type: 'logoCloud', id: 'c-logos', logos: [{ src: 'https://example.com/logo.svg' }] },
  { type: 'carousel', id: 'c-carrusel', slides: [{ src: 'https://example.com/slide.jpg' }] },
  { type: 'divider', id: 'c-separador' },
  { type: 'spacer', id: 'c-espaciador' },
  { type: 'contactForm', id: 'c-formulario' },
  { type: 'countdown', id: 'c-cuenta-atras', target: '2026-12-31T23:59' },
  { type: 'progressBar', id: 'c-progreso', label: 'Completado', value: 72 },
  { type: 'callout', id: 'c-aviso', text: 'Vista previa disponible.' },
  { type: 'rating', id: 'c-estrellas', value: 4, label: '4 de5' },
  {
    type: 'figure',
    id: 'c-figura',
    src: 'https://example.com/foto.jpg',
    caption: 'Piedra angular del proyecto',
  },
  {
    type: 'productCard',
    id: 'c-producto',
    image: 'https://example.com/producto.jpg',
    name: 'Zapatillas Runner',
    price: '59',
    badge: 'Nuevo',
  },
  {
    type: 'teamMemberCard',
    id: 'c-equipo',
    avatar: 'https://example.com/avatar.jpg',
    name: 'Ana Pérez',
    role: 'Diseño',
    social: [{ platform: 'github', href: 'https://github.com/ana' }],
  },
  {
    type: 'blogPostCard',
    id: 'c-post',
    image: 'https://example.com/post.jpg',
    date: '12 dic 2026',
    title: 'Cómo diseñar en minutos',
  },
  { type: 'marquee', id: 'c-marquesina', text: 'Envío gratis · Devoluciones' },
  { type: 'avatar', id: 'c-avatar', src: 'https://example.com/avatar.jpg', name: 'Ana' },
  {
    type: 'imageCard',
    id: 'c-image-card',
    image: 'https://example.com/card.jpg',
    title: 'Título de tarjeta',
  },
  {
    type: 'steps',
    id: 'c-pasos',
    items: [{ title: 'Paso uno', text: 'Describe el paso.' }],
  },
  { type: 'video', id: 'c-video', src: 'https://example.com/video.mp4' },
  {
    type: 'masonry',
    id: 'c-masonry',
    images: [{ src: 'https://example.com/f1.jpg', alt: 'Foto' }],
  },
  {
    type: 'flipCard',
    id: 'c-flip',
    frontTitle: 'Anverso',
    backText: 'Este es el dorso de la tarjeta.',
  },
  {
    type: 'tabs',
    id: 'c-pestanas',
    items: [
      { label: 'Inicio', text: 'Contenido de la pestaña.' },
      { label: 'Detalles', text: 'Segunda pestaña.' },
    ],
  },
  {
    type: 'hoverRevealCard',
    id: 'c-reveal',
    image: 'https://example.com/reveal.jpg',
    title: 'Título que se revela',
    text: 'Texto bajo la imagen.',
  },
  {
    type: 'breadcrumbs',
    id: 'c-miga',
    items: [
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda' },
    ],
  },
  {
    type: 'cardCarousel',
    id: 'c-carrusel-tarjetas',
    items: [
      {
        type: 'testimonialCard',
        id: 'c-slide-testimonio',
        quote: 'Una opinión para el carrusel.',
        author: 'Autor',
      },
    ],
  },
  { type: 'searchBar', id: 'c-buscador' },
  {
    type: 'comparisonTable',
    id: 'c-comparativa',
    plans: [
      { name: 'Básico', price: '0 €' },
      { name: 'Pro', price: '19 €/mes', highlight: true },
    ],
    features: [
      { label: 'Proyectos', values: ['1', 'Ilimitados'] },
      { label: 'Soporte', values: ['✓', '✓'] },
    ],
  },
  {
    type: 'tiltCard',
    id: 'c-inclinada',
    image: 'https://example.com/tilt.jpg',
    title: 'Tarjeta inclinada',
    text: 'Gira hacia el puntero en 3D.',
  },
  { type: 'kicker', id: 'c-antetitulo', text: 'Novedades' },
  {
    type: 'collage',
    id: 'c-collage',
    images: [
      { src: 'https://example.com/1.jpg', rotation: -6, depth: 0.8 },
      { src: 'https://example.com/2.jpg', rotation: 5, depth: 0.5 },
    ],
  },
  {
    type: 'frameSequence',
    id: 'c-pelicula',
    frames: [{ src: 'https://example.com/f1.jpg' }, { src: 'https://example.com/f2.jpg' }],
  },
  {
    type: 'spiralGallery',
    id: 'c-espiral',
    images: [
      { src: 'https://example.com/s1.jpg' },
      { src: 'https://example.com/s2.jpg' },
      { src: 'https://example.com/s3.jpg' },
    ],
  },
  {
    type: 'mediaRibbon',
    id: 'c-cinta',
    items: [
      { src: 'https://example.com/r1.jpg' },
      { src: 'https://example.com/r2.mp4', video: true },
    ],
  },
  {
    type: 'particlePortrait',
    id: 'c-retrato',
    src: 'https://example.com/retrato.jpg',
    alt: 'Retrato',
  },
  {
    type: 'hoverPreview',
    id: 'c-preview',
    items: [
      { label: 'Uno', href: '#', image: 'https://example.com/p1.jpg' },
      { label: 'Dos', href: '#', image: 'https://example.com/p2.jpg' },
    ],
  },
] as const;

describe('componentSchema', () => {
  it('tiene un sample válido por cada tipo del catálogo', () => {
    expect(validSamples).toHaveLength(45);
  });

  it.each(validSamples)('acepta el componente $type', (sample) => {
    expect(componentSchema.safeParse(sample).success).toBe(true);
  });

  it('rechaza un tipo desconocido', () => {
    const result = componentSchema.safeParse({ type: 'holograma', id: 'c-x' });
    expect(result.success).toBe(false);
  });

  it('la comparativa exige al menos dos planes', () => {
    const one = componentSchema.safeParse({
      type: 'comparisonTable',
      id: 'c-una',
      plans: [{ name: 'Único' }],
      features: [{ label: 'Algo', values: ['✓'] }],
    });
    expect(one.success).toBe(false);
  });

  it('la película con scroll exige al menos dos fotogramas', () => {
    const one = componentSchema.safeParse({
      type: 'frameSequence',
      id: 'c-una',
      frames: [{ src: 'https://example.com/f1.jpg' }],
    });
    expect(one.success).toBe(false);
  });

  it('rechaza ids que no son kebab-case', () => {
    const result = componentSchema.safeParse({ type: 'divider', id: 'Mi ID!' });
    expect(result.success).toBe(false);
  });

  it('aplica defaults a los botones anidados', () => {
    const parsed = componentSchema.parse({
      type: 'buttonGroup',
      id: 'c-group',
      buttons: [{ id: 'c-b', label: 'Ok' }],
    });

    expect(parsed.type).toBe('buttonGroup');
    if (parsed.type !== 'buttonGroup') return;
    expect(parsed.buttons[0]?.variant).toBe('solid');
    expect(parsed.buttons[0]?.size).toBe('md');
    expect(parsed.buttons[0]?.href).toBe('#');
    expect(parsed.buttons[0]?.newTab).toBe(false);
  });

  it('rellena los textos por defecto del formulario de contacto', () => {
    const parsed = componentSchema.parse({ type: 'contactForm', id: 'c-form' });

    expect(parsed.type).toBe('contactForm');
    if (parsed.type !== 'contactForm') return;
    expect(parsed.namePlaceholder).toBe('Tu nombre');
    expect(parsed.buttonText).toBe('Enviar mensaje');
    expect(parsed.successMessage).toContain('Gracias');
  });

  it('la cuenta atrás exige objetivo y texto de expiración', () => {
    expect(componentSchema.safeParse({ type: 'countdown', id: 'c-cd' }).success).toBe(false);

    const parsed = componentSchema.parse({
      type: 'countdown',
      id: 'c-cd',
      target: '2027-01-01T00:00',
    });
    expect(parsed.type).toBe('countdown');
    if (parsed.type !== 'countdown') return;
    expect(parsed.expiredText).toBe('¡Ha terminado!');
    expect(parsed.target).toBe('2027-01-01T00:00');
  });

  it('valida los límites del intervalo del carrusel (2s mínimo)', () => {
    const base = {
      type: 'carousel',
      id: 'c-c',
      slides: [{ src: 'https://example.com/s.jpg' }],
    };

    expect(componentSchema.safeParse({ ...base, intervalMs: 1000 }).success).toBe(false);
    expect(componentSchema.safeParse({ ...base, intervalMs: 2000 }).success).toBe(true);
    expect(componentSchema.safeParse({ ...base, intervalMs: 20000 }).success).toBe(false);
  });

  it('valida el rating de testimonios entre 0 y 5', () => {
    const base = { type: 'testimonialCard', id: 'c-t', quote: 'Hola', author: 'Ana' };

    expect(componentSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
    expect(componentSchema.safeParse({ ...base, rating: 5 }).success).toBe(true);
  });

  it('exige al menos una feature en pricingCard', () => {
    const result = componentSchema.safeParse({
      type: 'pricingCard',
      id: 'c-p',
      planName: 'Free',
      price: '0',
      features: [],
    });
    expect(result.success).toBe(false);
  });
});
