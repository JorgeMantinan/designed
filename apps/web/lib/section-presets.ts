import type { DesignSpecInput } from '@designed/schema';

import { newId, inDays } from './fields';

/**
 * Section presets: rich defaults created when the user adds a section.
 *
 * Every preset ships real content — multiple components, entrance animations
 * and (where it makes sense) hover animations or backgrounds — so a
 * non-technical client starts from a designed block instead of a blank
 * heading. Ids are generated per instance: adding the same preset twice must
 * keep ids globally unique (enforced by parseDesignSpec).
 */

type SectionInput = DesignSpecInput['sections'][number];
type RowInput = SectionInput['rows'][number];
type ColumnInput = RowInput['columns'][number];
type ComponentInput = ColumnInput['components'][number];

export function comp(
  type: ComponentTypeLike,
  id: string,
  props: Record<string, unknown>,
): ComponentInput {
  return { type, id, ...props } as ComponentInput;
}

type ComponentTypeLike = ComponentInput['type'];

export function makeSection(
  kind: SectionInput['kind'],
  rows: RowInput[],
  extra: Partial<SectionInput> = {},
): SectionInput {
  return { id: newId('seccion'), kind, width: 'contained', rows, ...extra };
}

export function makeRow(columns: ColumnInput[], extra: Partial<RowInput> = {}): RowInput {
  return { id: newId('fila'), stackBelow: 'mobile', columns, ...extra };
}

export function makeColumn(
  components: ComponentInput[],
  span = 12,
  contentAlign: 'stretch' | 'start' | 'center' | 'end' = 'stretch',
): ColumnInput {
  return {
    id: newId('columna'),
    span,
    hideOn: [],
    verticalAlign: 'start',
    contentAlign,
    components,
  };
}

export interface SectionPreset {
  /** Preset id (chips, lookup). May exceed the section-kind list. */
  id: string;
  label: string;
  description: string;
  icon: string;
  build: () => SectionInput;
}

function featureCard(title: string, text: string, icon: string): ComponentInput {
  return comp('featureCard', newId('tarjeta'), {
    icon,
    title,
    text,
    animation: { hover: { type: 'lift', intensity: 0.6 } },
  });
}

function testimonial(quote: string, author: string, role: string): ComponentInput {
  return comp('testimonialCard', newId('testimonio'), {
    quote,
    author,
    role,
    rating: 5,
    animation: { hover: { type: 'tilt', intensity: 0.4 } },
  });
}

export const SECTION_PRESETS: readonly SectionPreset[] = [
  {
    id: 'hero',
    label: 'Hero con degradado',
    description: 'Antetítulo, gran titular, texto y dos botones sobre degradado.',
    icon: '🦸',
    build: () =>
      makeSection(
        'hero',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Nuevo', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 1,
                  text: 'Un titular que engancha',
                  size: 'display',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in', delayMs: 100 } },
                }),
                comp('text', newId('texto'), {
                  text: 'Describe en una frase el valor de tu producto para quien te visita.',
                  align: 'center',
                  maxWidthPx: 560,
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Empezar', href: '#', variant: 'gradient' },
                    { id: newId('cta'), label: 'Saber más', href: '#', variant: 'outline' },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          background: {
            type: 'gradient',
            gradient: {
              type: 'linear',
              angle: 135,
              stops: [{ color: '#6C5CE7' }, { color: '#FD79A8', position: 100 }],
            },
          },
          animation: { entrance: { type: 'fade-in' } },
        },
      ),
  },
  {
    id: 'hero-full',
    label: 'Hero a pantalla completa',
    description: 'Ocupa toda la pantalla con fondo interactivo y titular que se escribe.',
    icon: '🖥️',
    build: () =>
      makeSection(
        'hero',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Nueva web', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 1,
                  text: 'De la idea a la web en un solo lugar',
                  size: 'display',
                  align: 'center',
                  tone: 'inverse',
                  animation: {
                    entrance: {
                      type: 'typewriter',
                      durationMs: 3000,
                      delayMs: 400,
                      trigger: 'load',
                    },
                  },
                }),
                comp('text', newId('texto'), {
                  text: 'Diseña, publica y exporta tu sitio sin escribir una línea de código.',
                  align: 'center',
                  maxWidthPx: 560,
                  tone: 'inverse',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Empezar gratis', href: '#', variant: 'gradient' },
                    { id: newId('cta'), label: 'Ver plantillas', href: '#', variant: 'outline' },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          width: 'full',
          minHeight: 'screen',
          background: {
            type: 'interactive',
            effect: 'spotlight',
            baseColor: '#0F172A',
            effectColor: '#FFFFFF',
            intensity: 0.55,
            speed: 0.4,
          },
          animation: { entrance: { type: 'fade-in' } },
        },
      ),
  },
  {
    id: 'features',
    label: 'Funciones (3 columnas)',
    description: 'Tres tarjetas con icono y efecto de elevación al pasar el ratón.',
    icon: '🧩',
    build: () =>
      makeSection(
        'features',
        [
          makeRow([
            makeColumn([featureCard('Velocidad', 'Carga inmediata y scroll suave.', 'zap')], 4),
            makeColumn([featureCard('Seguridad', 'Prácticas seguras por defecto.', 'shield')], 4),
            makeColumn([featureCard('Diseño', 'Componentes cuidados al píxel.', 'palette')], 4),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'pricing',
    label: 'Precios (3 planes)',
    description: 'Tres planes con el destacado elevado y zoom de entrada.',
    icon: '💰',
    build: () =>
      makeSection(
        'pricing',
        [
          makeRow([
            makeColumn(
              [
                comp('pricingCard', newId('precio'), {
                  planName: 'Básico',
                  price: '0',
                  features: ['1 diseño', 'Export estándar'],
                  cta: { id: newId('cta'), label: 'Empezar', variant: 'outline' },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('pricingCard', newId('precio'), {
                  planName: 'Pro',
                  price: '19',
                  highlighted: true,
                  features: ['Ilimitado', 'Export completo', 'Soporte'],
                  cta: { id: newId('cta'), label: 'Elegir Pro', variant: 'gradient' },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('pricingCard', newId('precio'), {
                  planName: 'Empresa',
                  price: '49',
                  features: ['Todo lo de Pro', 'Marca blanca'],
                  cta: { id: newId('cta'), label: 'Contactar', variant: 'solid' },
                }),
              ],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'zoom-in' } } },
      ),
  },
  {
    id: 'testimonials',
    label: 'Testimonios (3 tarjetas)',
    description: 'Tres citas con valoración y inclinación 3D al hover.',
    icon: '💬',
    build: () =>
      makeSection(
        'testimonials',
        [
          makeRow([
            makeColumn(
              [
                testimonial(
                  'Cambiaron por completo nuestra presencia online.',
                  'Ana Ruiz',
                  'Founder',
                ),
              ],
              4,
            ),
            makeColumn(
              [testimonial('El mejor equipo con el que hemos trabajado.', 'Luis Gómez', 'CTO')],
              4,
            ),
            makeColumn(
              [testimonial('Entregaron antes de lo prometido.', 'Marta López', 'Marketing')],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-left' } } },
      ),
  },
  {
    id: 'faq',
    label: 'Preguntas frecuentes',
    description: 'Acordeón nativo con separador animado y desenfoque de entrada.',
    icon: '❓',
    build: () =>
      makeSection(
        'faq',
        [
          makeRow([
            makeColumn([
              comp('heading', newId('titulo'), {
                level: 2,
                text: 'Preguntas frecuentes',
                align: 'center',
              }),
              comp('divider', newId('separador'), { animated: true }),
              comp('faqList', newId('faq'), {
                items: [
                  { question: '¿Puedo cancelar cuando quiera?', answer: 'Sí, sin permanencia.' },
                  { question: '¿El código es mío?', answer: 'Sí, la descarga es tuya.' },
                  { question: '¿Hay soporte?', answer: 'Sí, por correo y comunidad.' },
                ],
              }),
            ]),
          ]),
        ],
        { animation: { entrance: { type: 'blur-in' } } },
      ),
  },
  {
    id: 'cta',
    label: 'Llamada a la acción',
    description: 'Bloque de conversión con degradado y entrada de cortina.',
    icon: '📣',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: '¿Listo para empezar?',
                  align: 'center',
                }),
                comp('text', newId('texto'), {
                  text: 'Prueba gratis hoy, sin tarjeta de crédito.',
                  align: 'center',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [{ id: newId('cta'), label: 'Crear mi cuenta', variant: 'gradient' }],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          background: {
            type: 'gradient',
            gradient: {
              type: 'linear',
              angle: 90,
              stops: [{ color: '#FD79A8' }, { color: '#6C5CE7', position: 100 }],
            },
          },
          animation: { entrance: { type: 'reveal-up' } },
        },
      ),
  },
  {
    id: 'logos',
    label: 'Nube de logos',
    description: 'Cuatro logos en escala de grises que recuperan color al hover.',
    icon: '🏷️',
    build: () =>
      makeSection(
        'logos',
        [
          makeRow([
            makeColumn([
              comp('logoCloud', newId('logos'), {
                logos: [
                  { src: 'https://placehold.co/120x40?text=Uno', alt: 'Uno' },
                  { src: 'https://placehold.co/120x40?text=Dos', alt: 'Dos' },
                  { src: 'https://placehold.co/120x40?text=Tres', alt: 'Tres' },
                  { src: 'https://placehold.co/120x40?text=Cuatro', alt: 'Cuatro' },
                ],
              }),
            ]),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'stats',
    label: 'Cifras con spotlight',
    description: 'Cuatro números sobre un fondo interactivo que sigue al ratón.',
    icon: '🔢',
    build: () =>
      makeSection(
        'stats',
        [
          makeRow([
            makeColumn([comp('stat', newId('cifra'), { value: '98%', label: 'Satisfacción' })], 3),
            makeColumn([comp('stat', newId('cifra'), { value: '240', label: 'Proyectos' })], 3),
            makeColumn([comp('stat', newId('cifra'), { value: '15', label: 'Países' })], 3),
            makeColumn([comp('stat', newId('cifra'), { value: '10', label: 'Años' })], 3),
          ]),
        ],
        {
          background: { type: 'interactive', effect: 'spotlight', intensity: 0.5, speed: 0.5 },
          animation: { entrance: { type: 'slide-down' } },
        },
      ),
  },
  {
    id: 'carousel',
    label: 'Carrusel de proyectos',
    description: 'Tres diapositivas con sombreado, autoplay y flechas.',
    icon: '🎠',
    build: () =>
      makeSection(
        'carousel',
        [
          makeRow([
            makeColumn([
              comp('carousel', newId('carrusel'), {
                slides: [
                  { src: 'https://placehold.co/1200x675?text=Proyecto+1', alt: 'Proyecto 1' },
                  { src: 'https://placehold.co/1200x675?text=Proyecto+2', alt: 'Proyecto 2' },
                  { src: 'https://placehold.co/1200x675?text=Proyecto+3', alt: 'Proyecto 3' },
                ],
                overlay: { direction: 'to-bottom', intensity: 0.5 },
                autoplay: true,
              }),
            ]),
          ]),
        ],
        { width: 'full', animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'gallery',
    label: 'Galería de imágenes',
    description: 'Cuatro imágenes en rejilla con sombreados en diagonal.',
    icon: '🖼️',
    build: () => {
      const image = (label: string, direction: string): ComponentInput =>
        comp('image', newId('imagen'), {
          src: `https://placehold.co/600x400?text=${encodeURIComponent(label)}`,
          alt: label,
          radius: 'md',
          shadow: 'md',
          overlay: { direction, intensity: 0.45 },
          animation: { entrance: { type: 'reveal-up' } },
        });

      return makeSection(
        'gallery',
        [
          makeRow([
            makeColumn([image('Foto uno', 'to-bottom-right')], 6),
            makeColumn([image('Foto dos', 'to-left')], 6),
          ]),
          makeRow([
            makeColumn([image('Foto tres', 'to-top')], 6),
            makeColumn([image('Foto cuatro', 'to-bottom')], 6),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      );
    },
  },
  {
    id: 'team',
    label: 'Equipo (3 perfiles)',
    description: 'Tres miembros con icono y escala sutil al hover.',
    icon: '👥',
    build: () =>
      makeSection(
        'team',
        [
          makeRow([
            makeColumn(
              [featureCard('Ana Ruiz', 'Diseño de producto y dirección de arte.', 'users')],
              4,
            ),
            makeColumn(
              [
                comp('featureCard', newId('persona'), {
                  icon: 'users',
                  title: 'Luis Gómez',
                  text: 'Desarrollo front-end y animación.',
                  animation: { hover: { type: 'scale', intensity: 0.5 } },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('featureCard', newId('persona'), {
                  icon: 'users',
                  title: 'Marta López',
                  text: 'Estrategia y contenido.',
                  animation: { hover: { type: 'scale', intensity: 0.5 } },
                }),
              ],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'blog',
    label: 'Artículos (3 entradas)',
    description: 'Tres tarjetas de contenido enlazadas con elevación al hover.',
    icon: '📰',
    build: () =>
      makeSection(
        'blog',
        [
          makeRow([
            makeColumn(
              [
                comp('featureCard', newId('articulo'), {
                  icon: 'layout',
                  title: 'Cómo elegir tu paleta',
                  text: 'Contraste, emociones y marca en5 pasos.',
                  href: '#',
                  animation: { hover: { type: 'lift', intensity: 0.6 } },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('featureCard', newId('articulo'), {
                  icon: 'sparkles',
                  title: 'Animaciones con criterio',
                  text: 'Movimiento que acompaña al contenido, nunca lo distrae.',
                  href: '#',
                  animation: { hover: { type: 'lift', intensity: 0.6 } },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('featureCard', newId('articulo'), {
                  icon: 'code',
                  title: 'Exportar sin sorpresas',
                  text: 'Qué mirar en el ZIP antes de desplegar.',
                  href: '#',
                  animation: { hover: { type: 'lift', intensity: 0.6 } },
                }),
              ],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'contact',
    label: 'Bloque de contacto',
    description: 'Antetítulo, mensaje y botón con icono de correo.',
    icon: '📮',
    build: () =>
      makeSection(
        'contact',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Hablemos', tone: 'primary' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Cuéntanos tu proyecto',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Respondemos en menos de24 horas laborables.',
                  align: 'center',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    {
                      id: newId('cta'),
                      label: 'Escríbenos',
                      href: 'mailto:hola@ejemplo.com',
                      variant: 'solid',
                      icon: 'mail',
                    },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'blur-in' } } },
      ),
  },
  {
    id: 'fondo-interactivo',
    label: 'Fondo interactivo',
    description:
      'Sección sobre una constelación de puntos que se unen con el ratón. Cambia el efecto en «Fondo de la sección».',
    icon: '🌈',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Contenido sobre un fondo que se mueve',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Pasa el ratón por la sección: los puntos se unen con líneas a tu paso. Elige otro efecto (spotlight, lluvia, código…) en el panel de fondo.',
                  align: 'center',
                  maxWidthPx: 560,
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [{ id: newId('cta'), label: 'Probar el efecto', variant: 'gradient' }],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          background: { type: 'interactive', effect: 'constellation', intensity: 0.6, speed: 0.5 },
          animation: { entrance: { type: 'fade-in' } },
        },
      ),
  },
  {
    id: 'generic',
    label: 'Sección simple',
    description: 'Título, texto y separador animado como punto de partida neutro.',
    icon: '✏️',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Nueva sección',
                  align: 'center',
                  animation: { entrance: { type: 'slide-up' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Escribe aquí el contenido de esta sección.',
                  align: 'center',
                }),
                comp('divider', newId('separador'), { animated: true }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'horarios',
    label: 'Horario semanal',
    description: 'Días y horas en tres columnas con iconos de verificación.',
    icon: '🕐',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Horario de atención',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('featureList', newId('horario'), {
                  items: [
                    { icon: 'check', title: 'Lunes a viernes', text: '9:00 – 18:00 h' },
                    { icon: 'check', title: 'Sábados', text: '10:00 – 14:00 h' },
                    { icon: 'x', title: 'Domingos y festivos', text: 'Cerrado' },
                  ],
                  columns: 3,
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'ubicacion',
    label: 'Ubicación y cómo llegar',
    description: 'Mapa ilustrado al lado de la dirección y botones de ruta y llamada.',
    icon: '📍',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('image', newId('mapa'), {
                  src: 'https://placehold.co/800x520?text=Mapa',
                  alt: 'Mapa de la ubicación',
                  radius: 'lg',
                  shadow: 'md',
                  animation: { entrance: { type: 'reveal-up' } },
                }),
              ],
              6,
            ),
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Visítanos', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Dónde estamos',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Calle Mayor 12, 28013 Madrid. A 2 minutos del metro y con parking en la misma calle.',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    {
                      id: newId('cta'),
                      label: 'Cómo llegar',
                      href: 'https://maps.google.com/?q=Calle+Mayor+12+Madrid',
                      variant: 'gradient',
                      icon: 'map-pin',
                    },
                    {
                      id: newId('cta'),
                      label: 'Llamar',
                      href: 'tel:+34910000000',
                      variant: 'outline',
                      icon: 'phone',
                    },
                  ],
                }),
              ],
              6,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'productos',
    label: 'Productos (3 con precio)',
    description: 'Rejilla de productos con precio, ventajas y botón de compra.',
    icon: '🛒',
    build: () =>
      makeSection(
        'pricing',
        [
          makeRow([
            makeColumn(
              [
                comp('pricingCard', newId('producto'), {
                  planName: 'Producto esencial',
                  price: '19',
                  currency: '€',
                  period: '',
                  features: ['Material premium', 'Envío en 48 h', 'Garantía 2 años'],
                  cta: { id: newId('cta'), label: 'Añadir al carrito', variant: 'outline' },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('pricingCard', newId('producto'), {
                  planName: 'Producto pro',
                  price: '39',
                  currency: '€',
                  period: '',
                  highlighted: true,
                  features: ['Todo lo esencial', 'Personalización', 'Soporte prioritario'],
                  cta: { id: newId('cta'), label: 'Añadir al carrito', variant: 'gradient' },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('pricingCard', newId('producto'), {
                  planName: 'Pack completo',
                  price: '89',
                  currency: '€',
                  period: '',
                  features: ['3 unidades', 'Ahorro del 20%', 'Regalo de bienvenida'],
                  cta: { id: newId('cta'), label: 'Añadir al carrito', variant: 'solid' },
                }),
              ],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'pasos',
    label: 'Cómo funciona (3 pasos)',
    description: 'Tres pasos numerados con icono, título y descripción.',
    icon: '🧭',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Cómo funciona',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
              ],
              12,
              'center',
            ),
          ]),
          makeRow([
            makeColumn(
              [
                featureCard(
                  '1 · Elige',
                  'Escoge la plantilla que más se acerque a tu idea.',
                  'layout',
                ),
              ],
              4,
            ),
            makeColumn(
              [
                featureCard(
                  '2 · Personaliza',
                  'Cambia textos, colores y animaciones con clics.',
                  'palette',
                ),
              ],
              4,
            ),
            makeColumn(
              [featureCard('3 · Publica', 'Descarga el ZIP y despliega con pnpm dev.', 'zap')],
              4,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'boletin',
    label: 'Boletín / newsletter',
    description: 'Titular, promesa breve y botón de suscripción sobre degradado.',
    icon: '✉️',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Sin spam', tone: 'primary' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Suscríbete a nuestro boletín',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Una vez al mes: novedades, guías y ofertas. Baja cuando quieras.',
                  align: 'center',
                  maxWidthPx: 520,
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Quiero suscribirme', variant: 'gradient' },
                    { id: newId('cta'), label: 'Ver un ejemplo', href: '#', variant: 'ghost' },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          background: {
            type: 'gradient',
            gradient: {
              type: 'linear',
              angle: 120,
              stops: [{ color: '#6C5CE7' }, { color: '#FD79A8', position: 100 }],
            },
          },
          animation: { entrance: { type: 'blur-in' } },
        },
      ),
  },
  {
    id: 'formulario',
    label: 'Formulario de contacto',
    description: 'Nombre, email y mensaje con validación y confirmación al enviar.',
    icon: '🧾',
    build: () =>
      makeSection(
        'contact',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Escríbenos',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Rellena el formulario y te respondemos en menos de 24 horas.',
                  align: 'center',
                }),
                comp('contactForm', newId('formulario'), {}),
              ],
              8,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'cuenta-atras',
    label: 'Cuenta atrás (oferta)',
    description: 'Reloj en vivo con días, horas, minutos y segundos hasta la fecha.',
    icon: '⏳',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Oferta limitada', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: '¡La oferta termina pronto!',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('countdown', newId('cuenta-atras'), {
                  target: inDays(3),
                  label: 'Quedan',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [{ id: newId('cta'), label: 'Aprovechar ahora', variant: 'gradient' }],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'video',
    label: 'Vídeo destacado',
    description: 'Miniatura16:9 con sombra, texto de apoyo y botón de reproducción.',
    icon: '🎬',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Míralo en acción',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Un vídeo vale más que mil capturas: muestra tu producto funcionando de verdad.',
                  align: 'center',
                }),
                comp('image', newId('video'), {
                  src: 'https://placehold.co/1280x720?text=%E2%96%B6+V%C3%ADdeo',
                  alt: 'Miniatura del vídeo destacado',
                  ratio: '16:9',
                  radius: 'lg',
                  shadow: 'lg',
                  animation: { entrance: { type: 'blur-in' } },
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Ver tráiler', variant: 'gradient', icon: 'play' },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'descarga',
    label: 'Descarga la app',
    description: 'Antetítulo, mensaje y botones hacia las tiendas de aplicaciones.',
    icon: '📲',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Gratis', tone: 'primary' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Llévate tu web en el bolsillo',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Instálala en un toque y sigue funcionando aunque estés sin conexión.',
                  align: 'center',
                  maxWidthPx: 560,
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta-1'), label: 'App Store', variant: 'solid', icon: 'external' },
                    {
                      id: newId('cta-2'),
                      label: 'Google Play',
                      variant: 'outline',
                      icon: 'external',
                    },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-down' } } },
      ),
  },
  {
    id: 'ventajas',
    label: 'Lista de ventajas',
    description: 'featureList con iconos: hasta seis puntos en dos columnas.',
    icon: '✅',
    build: () =>
      makeSection(
        'features',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Por qué nos eligen',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('featureList', newId('ventajas'), {
                  columns: 2,
                  items: [
                    {
                      icon: 'zap',
                      title: 'Resultados rápidos',
                      text: 'Primeros avances en la primera semana.',
                    },
                    {
                      icon: 'shield',
                      title: 'Sin sorpresas',
                      text: 'Presupuesto cerrado y plazos por escrito.',
                    },
                    {
                      icon: 'sparkles',
                      title: 'Diseño a medida',
                      text: 'Nada de plantillas genéricas para tu marca.',
                    },
                    {
                      icon: 'users',
                      title: 'Soporte humano',
                      text: 'Hablas con quien ejecuta el proyecto.',
                    },
                    {
                      icon: 'check',
                      title: 'Accesible',
                      text: 'Contraste AA y navegación con teclado.',
                    },
                    {
                      icon: 'star',
                      title: 'Garantía30 días',
                      text: 'Si no convierte, lo revisamos gratis.',
                    },
                  ],
                  animation: { entrance: { type: 'slide-up' } },
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'llamada',
    label: 'Llamada directa',
    description: 'CTA con teléfono y correo: para negocios que cierran por teléfono.',
    icon: '📞',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: '¿Prefieres hablarlo?',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Llámanos y te atendemos en menos de dos minutos, sin formularios.',
                  align: 'center',
                  maxWidthPx: 520,
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    {
                      id: newId('cta-llamar'),
                      label: 'Llamar ahora',
                      href: 'tel:+34600000000',
                      variant: 'gradient',
                      icon: 'phone',
                    },
                    {
                      id: newId('cta-mail'),
                      label: 'Escríbenos',
                      href: 'mailto:hola@ejemplo.com',
                      variant: 'outline',
                      icon: 'mail',
                    },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'blur-in' } } },
      ),
  },
  {
    id: 'destacado',
    label: 'Testimonio destacado',
    description: 'Una cita grande de cliente centrada, ideal para cerrar bloques.',
    icon: '💬',
    build: () =>
      makeSection(
        'testimonials',
        [
          makeRow([
            makeColumn(
              [
                comp('testimonialCard', newId('testimonio'), {
                  quote:
                    'Llevábamos dos años posponiéndolo y en tres semanas teníamos la web nueva funcionando.',
                  author: 'Laura Méndez',
                  role: 'Directora, Estudio Norte',
                  rating: 5,
                }),
              ],
              8,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'sobre-nosotros',
    label: 'Sobre nosotros (imagen + texto)',
    description: 'Foto del equipo junto a la historia de la marca y un botón.',
    icon: '👋',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('image', newId('imagen'), {
                  src: 'https://placehold.co/600x480?text=Equipo',
                  alt: 'Foto del equipo',
                  radius: 'lg',
                  shadow: 'md',
                  animation: { entrance: { type: 'reveal-up' } },
                }),
              ],
              5,
            ),
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Quiénes somos', tone: 'primary' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Un equipo pequeño con grandes ideas',
                  animation: { entrance: { type: 'slide-up', delayMs: 80 } },
                }),
                comp('text', newId('texto'), {
                  text: 'Nacimos en un garaje con una idea clara: que cualquier negocio tenga una web bonita sin depender de nadie.',
                }),
                comp('text', newId('texto-2'), {
                  text: 'Hoy somos un puñado de diseñadores y desarrolladores que trabajan contigo de cerca, sin intermediarios ni plantillas genéricas.',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [{ id: newId('cta'), label: 'Conócenos', href: '#', variant: 'solid' }],
                }),
              ],
              7,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'split-60-40',
    label: 'Split asimétrico (60/40)',
    description: 'Relato en7/12 a la izquierda e imagen lateral en5/12.',
    icon: '◧',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Destacado', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Tu contenido, a tu medida',
                  animation: { entrance: { type: 'slide-left' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Combina bloques de texto e imagen con proporciones distintas: siete de doce para el relato y cinco para la imagen.',
                  animation: { entrance: { type: 'fade-in', delayMs: 100 } },
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [{ id: newId('cta'), label: 'Saber más', href: '#', variant: 'solid' }],
                }),
              ],
              7,
            ),
            makeColumn(
              [
                comp('image', newId('imagen'), {
                  src: 'https://placehold.co/720x560?text=Imagen',
                  alt: 'Imagen lateral del bloque dividido',
                  ratio: '4:3',
                  radius: 'lg',
                  shadow: 'md',
                  animation: { entrance: { type: 'reveal-up' } },
                }),
              ],
              5,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'split-70-30',
    label: 'Split asimétrico (70/30)',
    description: 'Imagen lateral en4/12 y contenido amplio en8/12.',
    icon: '◨',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('image', newId('imagen'), {
                  src: 'https://placehold.co/560x640?text=Imagen',
                  alt: 'Imagen estrecha del bloque dividido',
                  ratio: '3:4',
                  radius: 'lg',
                  shadow: 'md',
                  animation: { entrance: { type: 'reveal-up' } },
                }),
              ],
              4,
            ),
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'En detalle', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Más espacio para lo importante',
                  animation: { entrance: { type: 'slide-right' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Ocho de doce unidades para el mensaje y cuatro para la imagen: ideal cuando el texto manda y la foto acompaña.',
                  animation: { entrance: { type: 'fade-in', delayMs: 100 } },
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Ver ejemplo', href: '#', variant: 'outline' },
                  ],
                }),
              ],
              8,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'timeline',
    label: 'Nuestra historia (línea de tiempo)',
    description: 'Hitos de la marca en vertical con separadores animados.',
    icon: '📜',
    build: () => {
      const milestone = (year: string, title: string, text: string): RowInput =>
        makeRow([
          makeColumn(
            [
              comp('badge', newId('hito'), { label: year, tone: 'accent' }),
              comp('heading', newId('titulo-hito'), { level: 3, text: title }),
              comp('text', newId('texto-hito'), { text, maxWidthPx: 720 }),
            ],
            8,
          ),
        ]);
      const separator = (): RowInput =>
        makeRow([makeColumn([comp('divider', newId('separador'), { animated: true })], 12)]);

      return makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Nuestra historia',
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
          milestone(
            '2019',
            'El comienzo',
            'Dos personas, un portátil y la primera web para una panadería del barrio.',
          ),
          separator(),
          milestone(
            '2022',
            'Crecemos',
            'Diez clientes se convirtieron en mil y abrimos nuestro primer estudio.',
          ),
          separator(),
          milestone(
            'Hoy',
            'Seguimos aquí',
            'Más de trescientos proyectos después, seguimos cuidando cada detalle.',
          ),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      );
    },
  },
  {
    id: 'faq-doble',
    label: 'Preguntas frecuentes (2 columnas)',
    description: 'El FAQ repartido en dos columnas para páginas con muchas dudas.',
    icon: '❓',
    build: () =>
      makeSection(
        'faq',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Preguntas frecuentes',
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
          makeRow([
            makeColumn(
              [
                comp('faqList', newId('faq-1'), {
                  items: [
                    { question: '¿Puedo cancelar cuando quiera?', answer: 'Sí, sin permanencia.' },
                    { question: '¿El código es mío?', answer: 'Sí, la descarga es tuya.' },
                    { question: '¿Hay soporte?', answer: 'Sí, por correo y comunidad.' },
                  ],
                }),
              ],
              6,
            ),
            makeColumn(
              [
                comp('faqList', newId('faq-2'), {
                  items: [
                    { question: '¿Cuánto tarda?', answer: 'Las plantillas salen en minutos.' },
                    {
                      question: '¿Puedo usar mi dominio?',
                      answer: 'Sí, apunta el dominio donde quieras.',
                    },
                    {
                      question: '¿Incluye hosting?',
                      answer: 'Funciona en cualquier hosting estático.',
                    },
                  ],
                }),
              ],
              6,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'blur-in' } } },
      ),
  },
  {
    id: 'blog-destacado',
    label: 'Artículo destacado',
    description: 'Imagen grande junto al extracto del último post con su botón.',
    icon: '📰',
    build: () =>
      makeSection(
        'blog',
        [
          makeRow([
            makeColumn(
              [
                comp('image', newId('imagen'), {
                  src: 'https://placehold.co/800x500?text=Art%C3%ADculo',
                  alt: 'Portada del artículo',
                  radius: 'lg',
                  shadow: 'md',
                  ratio: '16:9',
                  animation: { entrance: { type: 'reveal-up' } },
                }),
              ],
              7,
            ),
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Nuevo artículo', tone: 'accent' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'El titular de tu último artículo',
                  animation: { entrance: { type: 'slide-up', delayMs: 80 } },
                }),
                comp('text', newId('texto'), {
                  text: 'Resume en dos o tres líneas de qué trata la entrada para que quien pase por aquí quiera hacer clic y leerla entera.',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Leer artículo', href: '#', variant: 'solid' },
                  ],
                }),
              ],
              5,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'banner-promo',
    label: 'Barra promocional',
    description: 'Banda estrecha con descuento y dos botones sobre degradado.',
    icon: '🏷️',
    build: () =>
      makeSection(
        'cta',
        [
          makeRow([
            makeColumn(
              [
                comp('badge', newId('badge'), { label: 'Solo hoy', tone: 'secondary' }),
                comp('heading', newId('titulo'), {
                  level: 3,
                  text: '−30% en el plan anual',
                  align: 'center',
                }),
                comp('buttonGroup', newId('botones'), {
                  buttons: [
                    { id: newId('cta'), label: 'Aprovechar oferta', variant: 'solid' },
                    { id: newId('cta-2'), label: 'Ver planes', variant: 'ghost' },
                  ],
                  align: 'center',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        {
          background: {
            type: 'gradient',
            gradient: {
              type: 'linear',
              angle: 90,
              stops: [{ color: '#6C5CE7' }, { color: '#00CEC9', position: 100 }],
            },
          },
          animation: { entrance: { type: 'fade-in' } },
        },
      ),
  },
  {
    id: 'confianza',
    label: 'Logos y cifras de confianza',
    description: 'Nube de logos sobre una fila de cuatro estadísticas.',
    icon: '🤝',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('logoCloud', newId('logos'), {
                  logos: [
                    { src: 'https://placehold.co/120x40?text=Uno', alt: 'Uno' },
                    { src: 'https://placehold.co/120x40?text=Dos', alt: 'Dos' },
                    { src: 'https://placehold.co/120x40?text=Tres', alt: 'Tres' },
                    { src: 'https://placehold.co/120x40?text=Cuatro', alt: 'Cuatro' },
                    { src: 'https://placehold.co/120x40?text=Cinco', alt: 'Cinco' },
                  ],
                }),
              ],
              12,
              'center',
            ),
          ]),
          makeRow([
            makeColumn(
              [comp('stat', newId('cifra'), { value: '12k', label: 'Clientes', suffix: '+' })],
              3,
            ),
            makeColumn(
              [comp('stat', newId('cifra'), { value: '4,9', label: 'Valoración', suffix: '/5' })],
              3,
            ),
            makeColumn([comp('stat', newId('cifra'), { value: '98%', label: 'Renuevan' })], 3),
            makeColumn([comp('stat', newId('cifra'), { value: '24h', label: 'Respuesta' })], 3),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'precios-2',
    label: 'Precios (2 planes)',
    description: 'Comparativa de dos planes: el básico junto al destacado.',
    icon: '💶',
    build: () =>
      makeSection(
        'pricing',
        [
          makeRow([
            makeColumn(
              [
                comp('pricingCard', newId('plan'), {
                  planName: 'Básico',
                  price: '19',
                  currency: '€',
                  period: '/mes',
                  features: ['Una web', 'Soporte por email', 'Actualizaciones'],
                  highlighted: false,
                  cta: { id: newId('cta'), label: 'Empezar', variant: 'outline' },
                  animation: { entrance: { type: 'slide-up' } },
                }),
              ],
              6,
            ),
            makeColumn(
              [
                comp('pricingCard', newId('plan'), {
                  planName: 'Pro',
                  price: '49',
                  currency: '€',
                  period: '/mes',
                  features: [
                    'Webs ilimitadas',
                    'Soporte prioritario',
                    'Dominio incluido',
                    'Sin marca de agua',
                  ],
                  highlighted: true,
                  cta: { id: newId('cta'), label: 'Elegir Pro', variant: 'gradient' },
                  animation: { entrance: { type: 'slide-up', delayMs: 120 } },
                }),
              ],
              6,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'collage',
    label: 'Collage con parallax',
    description:
      'Piezas de foto rotadas y esparcidas que siguen al puntero a distinta profundidad.',
    icon: '🖇️',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('kicker', newId('antetitulo'), { text: 'Recortes', align: 'center' }),
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Un collage que reacciona a tu ratón',
                  align: 'center',
                  animation: { entrance: { type: 'zoom-punch' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Cada pieza se mueve a su propia velocidad al mover el puntero, como recortes sobre la mesa.',
                  align: 'center',
                  maxWidthPx: 560,
                }),
                comp('collage', newId('collage'), {
                  images: [
                    {
                      src: 'https://placehold.co/400x400?text=1',
                      alt: 'Recorte 1',
                      rotation: -6,
                      depth: 0.85,
                    },
                    {
                      src: 'https://placehold.co/400x400?text=2',
                      alt: 'Recorte 2',
                      rotation: 5,
                      depth: 0.5,
                    },
                    {
                      src: 'https://placehold.co/400x400?text=3',
                      alt: 'Recorte 3',
                      rotation: -3,
                      depth: 0.7,
                    },
                    {
                      src: 'https://placehold.co/400x400?text=4',
                      alt: 'Recorte 4',
                      rotation: 7,
                      depth: 0.4,
                    },
                  ],
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'pelicula-scroll',
    label: 'Película con scroll',
    description: 'Un escenario a pantalla completa que avanza entre fotogramas al hacer scroll.',
    icon: '🎬',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'La cámara avanza con tu scroll',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('frameSequence', newId('pelicula'), {
                  frames: [1, 2, 3, 4, 5].map((n) => ({
                    src: `https://placehold.co/1600x900?text=Fotograma+${n}`,
                  })),
                  scrollLength: 4,
                  label: 'Fotogramas de demostración (1-5)',
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'comparativa',
    label: 'Comparativa de planes',
    description: 'Tabla de funciones frente a frente con el plan destacado.',
    icon: '⚖️',
    build: () =>
      makeSection(
        'pricing',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Compara tus opciones',
                  align: 'center',
                  animation: { entrance: { type: 'fade-in' } },
                }),
                comp('text', newId('texto'), {
                  text: 'Todas las funciones de un vistazo, con el plan recomendado resaltado.',
                  align: 'center',
                  maxWidthPx: 560,
                }),
                comp('comparisonTable', newId('tabla'), {
                  plans: [
                    { name: 'Básico', price: '0 €' },
                    { name: 'Pro', price: '19 €/mes', highlight: true },
                    { name: 'Empresa', price: '49 €/mes' },
                  ],
                  features: [
                    { label: 'Proyectos activos', values: ['1', 'Ilimitados', 'Ilimitados'] },
                    { label: 'Espacio en la nube', values: ['2 GB', '50 GB', '500 GB'] },
                    { label: 'Exportación sin marca', values: ['✗', '✓', '✓'] },
                    { label: 'Soporte prioritario', values: ['✗', '✓', '✓'] },
                    { label: 'Usuarios del equipo', values: ['1', '5', 'Sin límite'] },
                  ],
                  animation: { entrance: { type: 'fade-in', delayMs: 100 } },
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'galeria-masonry',
    label: 'Galería tipo Pinterest',
    description: 'Mosaico de imágenes con alturas variables en CSS puro.',
    icon: '🖼️',
    build: () =>
      makeSection(
        'gallery',
        [
          makeRow([
            makeColumn(
              [
                comp('masonry', newId('mosaico'), {
                  images: [
                    { src: 'https://placehold.co/600x800?text=Uno', alt: 'Foto uno' },
                    { src: 'https://placehold.co/600x400?text=Dos', alt: 'Foto dos' },
                    { src: 'https://placehold.co/600x600?text=Tres', alt: 'Foto tres' },
                    { src: 'https://placehold.co/600x450?text=Cuatro', alt: 'Foto cuatro' },
                    { src: 'https://placehold.co/600x750?text=Cinco', alt: 'Foto cinco' },
                    { src: 'https://placehold.co/600x500?text=Seis', alt: 'Foto seis' },
                  ],
                  columns: '3',
                }),
              ],
              12,
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'proceso-pasos',
    label: 'Proceso (pasos numerados)',
    description: 'Tres pasos con los números de la marca y descripción.',
    icon: '🔢',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Cómo funciona',
                  align: 'center',
                }),
                comp('steps', newId('pasos'), {
                  items: [
                    {
                      title: 'Elige una plantilla',
                      text: 'Empieza de cero o sobre una de nuestras bases.',
                    },
                    {
                      title: 'Personaliza el diseño',
                      text: 'Cambia textos, colores y secciones sin escribir código.',
                    },
                    {
                      title: 'Publica en tu dominio',
                      text: 'Exporta el ZIP y súbelo a tu hosting en un minuto.',
                    },
                  ],
                }),
              ],
              12,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
  {
    id: 'reproductor',
    label: 'Vídeo con reproductor',
    description: 'Reproductor HTML5 con portada y pie, sin dependencias.',
    icon: '🎬',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('video', newId('video'), {
                  src: 'https://example.com/demo.mp4',
                  poster: 'https://placehold.co/1280x720?text=Portada',
                  label: 'Demo del producto (2 min)',
                }),
              ],
              8,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'fade-in' } } },
      ),
  },
  {
    id: 'contenido-en-pestanas',
    label: 'Contenido en pestañas',
    description: 'Tres pestañas con CSS puro: sin JavaScript y accesibles.',
    icon: '🗂️',
    build: () =>
      makeSection(
        'generic',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'La información, ordenada',
                  align: 'center',
                }),
                comp('tabs', newId('pestanas'), {
                  items: [
                    {
                      label: 'Características',
                      title: 'Todo lo que incluye',
                      text: 'Editores visuales, export de código real y animaciones listas para usar.',
                    },
                    {
                      label: 'Precios',
                      title: 'Planes simples',
                      text: 'Empieza gratis y pasa a Pro solo cuando necesites dominio propio.',
                    },
                    {
                      label: 'Soporte',
                      title: 'Estamos aquí',
                      text: 'Respuesta por email en menos de24 horas laborables.',
                    },
                  ],
                }),
              ],
              10,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'blur-in' } } },
      ),
  },
  {
    id: 'opiniones-carrusel',
    label: 'Opiniones en carrusel',
    description: 'Testimonios deslizables con flechas y puntos.',
    icon: '🎠',
    build: () =>
      makeSection(
        'testimonials',
        [
          makeRow([
            makeColumn(
              [
                comp('heading', newId('titulo'), {
                  level: 2,
                  text: 'Lo que dicen de nosotros',
                  align: 'center',
                }),
                comp('cardCarousel', newId('carrusel'), {
                  items: [
                    {
                      type: 'testimonialCard',
                      id: newId('testimonio'),
                      quote: 'Nos entregaron la web en dos semanas y el tráfico se duplicó.',
                      author: 'Carla Ruiz',
                      role: 'Directora, Alma Studio',
                      rating: 5,
                    },
                    {
                      type: 'testimonialCard',
                      id: newId('testimonio'),
                      quote: 'El editor es tan simple que mi equipo publica sin llamarme.',
                      author: 'Diego Sanz',
                      role: 'Fundador, Nube Verde',
                      rating: 5,
                    },
                    {
                      type: 'testimonialCard',
                      id: newId('testimonio'),
                      quote: 'Cero sorpresas: el código exportado es exactamente lo que veía.',
                      author: 'Marta León',
                      role: 'CTO, Faro Digital',
                      rating: 5,
                    },
                  ],
                }),
              ],
              8,
              'center',
            ),
          ]),
        ],
        { animation: { entrance: { type: 'slide-up' } } },
      ),
  },
];

/** Builds a fresh section for a preset id (null when unknown). */
export function createSectionFromPreset(id: string): SectionInput | null {
  return SECTION_PRESETS.find((preset) => preset.id === id)?.build() ?? null;
}
