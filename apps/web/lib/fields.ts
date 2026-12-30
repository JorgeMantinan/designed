import type { ComponentSpec, ComponentType } from '@designed/schema';
import { LIGHTING_STYLES, SOCIAL_PLATFORMS } from '@designed/schema';

import { LIGHTING_LABELS } from './style-labels';

/**
 * Declarative field descriptors: each component type declares its editable
 * fields here and a single generic editor renders the form. Adding a field =
 * one descriptor, no new form components.
 */

export type FieldDescriptor =
  | {
      key: string;
      kind: 'text';
      label: string;
      placeholder?: string;
      hint?: string;
      /** Muestra el botón "Subir imagen" junto al campo (archivos locales). */
      upload?: boolean;
    }
  | { key: string; kind: 'textarea'; label: string; rows?: number; hint?: string }
  | {
      key: string;
      kind: 'number';
      label: string;
      min?: number;
      max?: number;
      step?: number;
      hint?: string;
    }
  | { key: string; kind: 'color'; label: string; hint?: string }
  /**
   * Color de un botón: además del campo normal muestra la fila de
   * combinaciones con la paleta (chips con preview del fg legible).
   */
  | { key: string; kind: 'buttonColor'; label: string; hint?: string }
  | { key: string; kind: 'icon'; label: string }
  | {
      key: string;
      kind: 'select';
      label: string;
      options: { value: string; label: string }[];
      /** Emit a number instead of a string (e.g. heading level). */
      valueType?: 'number';
      hint?: string;
    }
  | { key: string; kind: 'checkbox'; label: string }
  | {
      key: string;
      kind: 'list';
      label: string;
      itemFields: FieldDescriptor[];
      addLabel: string;
      maxItems?: number;
      /** List of plain strings rendered as a single text field per item. */
      itemKind?: 'text';
      hint?: string;
      createItem: () => Record<string, unknown> | string;
    }
  | {
      key: string;
      kind: 'optional-object';
      label: string;
      create: () => Record<string, unknown>;
      fields: FieldDescriptor[];
    };

type SelectOption = { value: string; label: string };

const ALIGN_OPTIONS: SelectOption[] = [
  { value: 'left', label: 'Izquierda' },
  { value: 'center', label: 'Centro' },
  { value: 'right', label: 'Derecha' },
];

const TONE_OPTIONS: SelectOption[] = [
  { value: 'default', label: 'Normal' },
  { value: 'primary', label: 'Primario' },
  { value: 'muted', label: 'Apagado' },
  { value: 'inverse', label: 'Inverso' },
];

const OVERLAY_DIRECTIONS: SelectOption[] = [
  { value: 'to-right', label: 'Lateral →' },
  { value: 'to-left', label: '← Lateral' },
  { value: 'to-bottom', label: 'Vertical ↓' },
  { value: 'to-top', label: '↑ Vertical' },
  { value: 'to-bottom-right', label: 'Diagonal ↘' },
  { value: 'to-bottom-left', label: 'Diagonal ↙' },
  { value: 'to-top-right', label: 'Diagonal ↗' },
  { value: 'to-top-left', label: 'Diagonal ↖' },
  { value: 'center', label: 'Radial' },
];

const OVERLAY_FIELDS: FieldDescriptor[] = [
  {
    key: 'overlay.type',
    kind: 'select',
    label: 'Tipo',
    options: [
      { value: 'gradient', label: 'Degradado' },
      { value: 'duotone', label: 'Duotono' },
      { value: 'vignette', label: 'Viñeta' },
    ],
  },
  { key: 'overlay.direction', kind: 'select', label: 'Dirección', options: OVERLAY_DIRECTIONS },
  { key: 'overlay.color', kind: 'color', label: 'Color' },
  { key: 'overlay.colorTo', kind: 'color', label: 'Color secundario' },
  { key: 'overlay.intensity', kind: 'number', label: 'Intensidad', min: 0, max: 1, step: 0.05 },
];

/**
 * Descriptors for editing the header menu (items + nested submenu) and the
 * footer (columns with links, social networks) with the generic FieldsForm.
 */
export const HEADER_MENU_FIELDS: FieldDescriptor[] = [
  {
    key: 'items',
    kind: 'list',
    label: 'Elementos del menú',
    addLabel: 'Añadir elemento',
    maxItems: 10,
    createItem: () => ({ id: newId('nav'), label: 'Nuevo enlace', href: '#' }),
    itemFields: [
      { key: 'label', kind: 'text', label: 'Texto' },
      { key: 'href', kind: 'text', label: 'Enlace', placeholder: '#seccion' },
      {
        key: 'children',
        kind: 'list',
        label: 'Submenú',
        addLabel: 'Añadir subelemento',
        maxItems: 8,
        createItem: () => ({ id: newId('nav-sub'), label: 'Subenlace', href: '#' }),
        itemFields: [
          { key: 'label', kind: 'text', label: 'Texto' },
          { key: 'href', kind: 'text', label: 'Enlace' },
          { key: 'badge', kind: 'text', label: 'Etiqueta (opcional)' },
        ],
      },
    ],
  },
];

/**
 * Descriptores de UNA columna del pie + su lista completa: los usa el
 * editor de filas (FooterRowsEditor), que agrupa varias listas de estas.
 */
export const FOOTER_COLUMN_LIST: Extract<FieldDescriptor, { kind: 'list' }> = {
  key: 'columns',
  kind: 'list',
  label: 'Columnas de enlaces',
  addLabel: 'Añadir columna',
  maxItems: 6,
  createItem: () => ({
    id: newId('footer-col'),
    title: 'Nueva columna',
    links: [],
    contentAlign: 'start',
  }),
  itemFields: [
    { key: 'title', kind: 'text', label: 'Título' },
    {
      key: 'contentAlign',
      kind: 'select',
      label: 'Alineación del contenido',
      hint: 'Cómo se coloca el título y los enlaces dentro de esta columna.',
      options: [
        { value: 'start', label: 'Izquierda' },
        { value: 'center', label: 'Centro' },
        { value: 'end', label: 'Derecha' },
      ],
    },
    {
      key: 'links',
      kind: 'list',
      label: 'Enlaces',
      addLabel: 'Añadir enlace',
      maxItems: 12,
      createItem: () => ({ label: 'Enlace', href: '#' }),
      itemFields: [
        { key: 'label', kind: 'text', label: 'Texto' },
        { key: 'href', kind: 'text', label: 'Destino' },
      ],
    },
  ],
};

export const FOOTER_FIELDS: FieldDescriptor[] = [
  {
    key: 'layout',
    kind: 'select',
    label: 'Diseño del pie',
    options: [
      { value: 'classic', label: 'Clásico (marca + columnas)' },
      { value: 'centered', label: 'Centrado (todo al centro)' },
      { value: 'minimal', label: 'Mínimo (solo redes y copyright)' },
    ],
  },
  {
    key: 'columnsPerRow',
    kind: 'select',
    label: 'Columnas por fila',
    hint: 'Solo con UNA fila de columnas: en pantallas grandes, N columnas por fila (en móvil se apilan).',
    options: [
      { value: 'auto', label: 'Automático (las que quepan)' },
      { value: '1', label: '1 por fila' },
      { value: '2', label: '2 por fila' },
      { value: '3', label: '3 por fila' },
      { value: '4', label: '4 por fila' },
      { value: '6', label: '6 por fila' },
    ],
  },
  { key: 'newsletter', kind: 'checkbox', label: 'Mostrar formulario de newsletter' },
  {
    key: 'itemAnimation.type',
    kind: 'select',
    label: 'Animación de los enlaces (al pasar el ratón)',
    options: [
      { value: 'none', label: 'Ninguna' },
      { value: 'lift', label: 'Elevación' },
      { value: 'scale', label: 'Escala' },
      { value: 'glow', label: 'Resplandor' },
      { value: 'tilt', label: 'Inclinación 3D' },
      { value: 'shine', label: 'Destello' },
      { value: 'underline', label: 'Subrayado creciente' },
      { value: 'border-draw', label: 'Borde de acento' },
    ],
  },
  { key: 'brandText', kind: 'textarea', label: 'Texto de la marca', rows: 2 },
  { key: 'copyright', kind: 'text', label: 'Copyright', placeholder: '© 2026 Mi web' },
  {
    key: 'legal',
    kind: 'list',
    label: 'Enlaces legales',
    hint: 'Barra inferior del pie: Aviso legal, Privacidad, Cookies…',
    addLabel: 'Añadir enlace legal',
    maxItems: 6,
    createItem: () => ({ label: 'Aviso legal', href: '#' }),
    itemFields: [
      { key: 'label', kind: 'text', label: 'Texto' },
      { key: 'href', kind: 'text', label: 'Enlace', placeholder: '#' },
    ],
  },
  {
    key: 'social',
    kind: 'list',
    label: 'Redes sociales',
    addLabel: 'Añadir red',
    maxItems: 8,
    createItem: () => ({ platform: 'github', href: 'https://github.com/' }),
    itemFields: [
      {
        key: 'platform',
        kind: 'select',
        label: 'Red',
        options: [
          { value: 'x', label: 'X (Twitter)' },
          { value: 'github', label: 'GitHub' },
          { value: 'instagram', label: 'Instagram' },
          { value: 'linkedin', label: 'LinkedIn' },
          { value: 'youtube', label: 'YouTube' },
          { value: 'tiktok', label: 'TikTok' },
          { value: 'discord', label: 'Discord' },
          { value: 'facebook', label: 'Facebook' },
        ],
      },
      { key: 'href', kind: 'text', label: 'Enlace' },
    ],
  },
];

export const BUTTON_VARIANT_OPTIONS: SelectOption[] = [
  { value: 'solid', label: 'Sólido (relleno de color)' },
  { value: 'outline', label: 'Contorno (solo borde)' },
  { value: 'ghost', label: 'Fantasma (transparente)' },
  { value: 'gradient', label: 'Degradado' },
  { value: 'soft', label: 'Suave (tinte ligero)' },
  { value: 'glass', label: 'Cristal (esmerilado)' },
  { value: 'neon', label: 'Neón (brillo de borde)' },
  { value: 'brutal', label: 'Brutalista (sombra dura)' },
];

/** Presets de iluminación como opciones de select (compartido: botones…). */
export const LIGHTING_OPTIONS: SelectOption[] = LIGHTING_STYLES.map((value) => ({
  value,
  label: LIGHTING_LABELS[value] ?? value,
}));

const BUTTON_ITEM_FIELDS: FieldDescriptor[] = [
  { key: 'label', kind: 'text', label: 'Texto' },
  { key: 'href', kind: 'text', label: 'Enlace', placeholder: '#seccion' },
  {
    key: 'variant',
    kind: 'select',
    label: 'Estilo',
    options: BUTTON_VARIANT_OPTIONS,
  },
  {
    key: 'shape',
    kind: 'select',
    label: 'Forma',
    options: [
      { value: 'theme', label: 'Del tema (radio global)' },
      { value: 'rect', label: 'Rectangular' },
      { value: 'rounded', label: 'Redondeado' },
      { value: 'pill', label: 'Píldora' },
      { value: 'circle', label: 'Circular (ideal con icono)' },
      { value: 'tag', label: 'Etiqueta' },
      { value: 'bubble', label: 'Burbuja' },
    ],
  },
  { key: 'color', kind: 'buttonColor', label: 'Color del botón (vacío = paleta)' },
  { key: 'hoverColor', kind: 'color', label: 'Color al pasar el ratón (opcional)' },
  { key: 'icon', kind: 'icon', label: 'Icono' },
  {
    key: 'lighting',
    kind: 'select',
    label: 'Iluminación (luz sobre el botón)',
    options: LIGHTING_OPTIONS,
    hint: 'Pinta una luz fotográfica solo en este botón; se combina con la global.',
  },
];

/** Editable fields for every component type of the union. */
export const COMPONENT_FIELDS: Record<ComponentType, FieldDescriptor[]> = {
  heading: [
    {
      key: 'size',
      kind: 'select',
      label: 'Tamaño del título',
      hint: '«Automático» sigue la jerarquía de abajo; elegir un tamaño lo sobreescribe.',
      options: [
        { value: '', label: 'Automático (por jerarquía)' },
        { value: 'display', label: 'Enorme (display)' },
        { value: 'xl', label: 'Muy grande' },
        { value: 'lg', label: 'Grande' },
        { value: 'md', label: 'Medio' },
        { value: 'sm', label: 'Pequeño' },
      ],
    },
    {
      key: 'level',
      kind: 'select',
      valueType: 'number',
      label: 'Jerarquía del título (h1-h6)',
      hint: 'Así los buscadores entienden la estructura: h1 = título principal (uno por página), h2 = apartados, h3+ = sub apartados.',
      options: [
        { value: '1', label: 'Máxima · h1' },
        { value: '2', label: 'Alta · h2' },
        { value: '3', label: 'Media · h3' },
        { value: '4', label: 'Baja · h4' },
        { value: '5', label: 'Mínima · h5' },
        { value: '6', label: 'Mínima · h6' },
      ],
    },
    { key: 'text', kind: 'textarea', label: 'Texto', rows: 2 },
    { key: 'align', kind: 'select', label: 'Alineación', options: ALIGN_OPTIONS },
    { key: 'tone', kind: 'select', label: 'Color', options: TONE_OPTIONS },
    { key: 'color', kind: 'color', label: 'Color personalizado (opcional)' },
  ],
  text: [
    { key: 'text', kind: 'textarea', label: 'Texto', rows: 4 },
    { key: 'align', kind: 'select', label: 'Alineación', options: ALIGN_OPTIONS },
    { key: 'tone', kind: 'select', label: 'Color', options: TONE_OPTIONS },
    { key: 'color', kind: 'color', label: 'Color personalizado (opcional)' },
    { key: 'maxWidthPx', kind: 'number', label: 'Ancho máx. (px)', min: 100, max: 1200 },
  ],
  buttonGroup: [
    {
      key: 'buttons',
      kind: 'list',
      label: 'Botones',
      itemFields: BUTTON_ITEM_FIELDS,
      createItem: () => ({ id: newId('boton'), label: 'Nuevo botón', href: '#', variant: 'solid' }),
      addLabel: 'Añadir botón',
      maxItems: 5,
    },
    {
      key: 'direction',
      kind: 'select',
      label: 'Dirección',
      hint: 'Horizontal o vertical — solo se nota con 2 o más botones.',
      options: [
        { value: 'row', label: 'Horizontal' },
        { value: 'column', label: 'Vertical' },
      ],
    },
    {
      key: 'align',
      kind: 'select',
      label: 'Alineación',
      hint: 'Dónde se colocan los botones dentro de su columna.',
      options: ALIGN_OPTIONS,
    },
    {
      key: 'gapPx',
      kind: 'number',
      label: 'Separación (px)',
      hint: 'Distancia entre botones — solo se nota con 2 o más botones.',
      min: 0,
      max: 80,
    },
  ],
  badge: [
    { key: 'label', kind: 'text', label: 'Texto' },
    {
      key: 'tone',
      kind: 'select',
      label: 'Estilo',
      options: [
        { value: 'primary', label: 'Primario' },
        { value: 'secondary', label: 'Secundario' },
        { value: 'accent', label: 'Acento' },
        { value: 'neutral', label: 'Neutro' },
      ],
    },
  ],
  image: [
    { key: 'src', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    {
      key: 'ratio',
      kind: 'select',
      label: 'Proporción',
      options: [
        { value: 'auto', label: 'Automática' },
        { value: '1:1', label: '1:1' },
        { value: '4:3', label: '4:3' },
        { value: '16:9', label: '16:9' },
        { value: '3:4', label: '3:4' },
        { value: '21:9', label: '21:9' },
      ],
    },
    {
      key: 'radius',
      kind: 'select',
      label: 'Esquinas',
      options: [
        { value: 'none', label: 'Sin radio' },
        { value: 'sm', label: 'Pequeño' },
        { value: 'md', label: 'Medio' },
        { value: 'lg', label: 'Grande' },
        { value: 'pill', label: 'Píldora' },
      ],
    },
    {
      key: 'shadow',
      kind: 'select',
      label: 'Sombra',
      options: [
        { value: 'none', label: 'Ninguna' },
        { value: 'sm', label: 'Suave' },
        { value: 'md', label: 'Media' },
        { value: 'lg', label: 'Grande' },
      ],
    },
    ...OVERLAY_FIELDS,
  ],
  featureCard: [
    { key: 'icon', kind: 'icon', label: 'Icono' },
    { key: 'title', kind: 'text', label: 'Título' },
    { key: 'text', kind: 'textarea', label: 'Descripción', rows: 3 },
    { key: 'align', kind: 'select', label: 'Alineación', options: ALIGN_OPTIONS },
    { key: 'href', kind: 'text', label: 'Enlace (opcional)' },
  ],
  pricingCard: [
    { key: 'planName', kind: 'text', label: 'Nombre del plan' },
    { key: 'price', kind: 'text', label: 'Precio' },
    { key: 'currency', kind: 'text', label: 'Moneda' },
    { key: 'period', kind: 'text', label: 'Periodo' },
    { key: 'highlighted', kind: 'checkbox', label: 'Destacado' },
    {
      key: 'features',
      kind: 'list',
      label: 'Ventajas',
      itemKind: 'text',
      itemFields: [{ key: 'value', kind: 'text', label: 'Ventaja' }],
      createItem: () => 'Nueva ventaja',
      addLabel: 'Añadir ventaja',
      maxItems: 10,
    },
    {
      key: 'cta',
      kind: 'optional-object',
      label: 'Botón',
      create: () => ({ id: newId('cta'), label: 'Elegir plan', href: '#', variant: 'solid' }),
      fields: BUTTON_ITEM_FIELDS,
    },
  ],
  testimonialCard: [
    { key: 'quote', kind: 'textarea', label: 'Cita', rows: 3 },
    { key: 'author', kind: 'text', label: 'Autor' },
    { key: 'role', kind: 'text', label: 'Cargo' },
    { key: 'avatarUrl', kind: 'text', label: 'URL del avatar' },
    { key: 'rating', kind: 'number', label: 'Valoración (0-5)', min: 0, max: 5, step: 1 },
  ],
  stat: [
    { key: 'value', kind: 'text', label: 'Valor' },
    { key: 'label', kind: 'text', label: 'Etiqueta' },
    { key: 'suffix', kind: 'text', label: 'Sufijo' },
  ],
  featureList: [
    { key: 'columns', kind: 'number', label: 'Columnas (1-3)', min: 1, max: 3, step: 1 },
    {
      key: 'items',
      kind: 'list',
      label: 'Elementos',
      itemFields: [
        { key: 'icon', kind: 'icon', label: 'Icono' },
        { key: 'title', kind: 'text', label: 'Título' },
        { key: 'text', kind: 'textarea', label: 'Texto', rows: 2 },
      ],
      createItem: () => ({ title: 'Nuevo título', text: 'Descripción' }),
      addLabel: 'Añadir elemento',
      maxItems: 12,
    },
  ],
  faqList: [
    {
      key: 'radius',
      kind: 'select',
      label: 'Forma de las preguntas',
      options: [
        { value: 'sm', label: 'Poco redondeado' },
        { value: 'md', label: 'Redondeado' },
        { value: 'lg', label: 'Muy redondeado' },
        { value: 'pill', label: 'Píldora' },
      ],
    },
    { key: 'color', kind: 'color', label: 'Color de las preguntas (opcional)' },
    {
      key: 'backgroundColor',
      kind: 'color',
      label: 'Color de fondo de las preguntas (opcional)',
    },
    {
      key: 'backgroundTo',
      kind: 'color',
      label: 'Color final del degradado (opcional)',
      hint: 'Si también eliges color de fondo, los dos forman un degradado.',
    },
    {
      key: 'items',
      kind: 'list',
      label: 'Preguntas',
      itemFields: [
        { key: 'question', kind: 'text', label: 'Pregunta' },
        { key: 'answer', kind: 'textarea', label: 'Respuesta', rows: 3 },
      ],
      createItem: () => ({ question: 'Nueva pregunta', answer: 'Respuesta' }),
      addLabel: 'Añadir pregunta',
      maxItems: 20,
    },
  ],
  logoCloud: [
    { key: 'grayscale', kind: 'checkbox', label: 'Escala de grises' },
    {
      key: 'logos',
      kind: 'list',
      label: 'Logos',
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
      ],
      createItem: () => ({ src: 'https://placehold.co/120x40', alt: 'Logo' }),
      addLabel: 'Añadir logo',
      maxItems: 24,
    },
  ],
  carousel: [
    { key: 'autoplay', kind: 'checkbox', label: 'Reproducción automática' },
    {
      key: 'intervalMs',
      kind: 'number',
      label: 'Intervalo (ms)',
      min: 2000,
      max: 15000,
      step: 500,
    },
    { key: 'showDots', kind: 'checkbox', label: 'Mostrar puntos' },
    { key: 'showArrows', kind: 'checkbox', label: 'Mostrar flechas' },
    {
      key: 'ratio',
      kind: 'select',
      label: 'Proporción',
      options: [
        { value: '16:9', label: '16:9' },
        { value: '4:3', label: '4:3' },
        { value: '3:2', label: '3:2' },
        { value: '21:9', label: '21:9' },
      ],
    },
    ...OVERLAY_FIELDS,
    {
      key: 'slides',
      kind: 'list',
      label: 'Diapositivas',
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
        { key: 'title', kind: 'text', label: 'Título' },
      ],
      createItem: () => ({ src: 'https://placehold.co/800x450', alt: 'Diapositiva' }),
      addLabel: 'Añadir diapositiva',
      maxItems: 12,
    },
  ],
  divider: [
    { key: 'thicknessPx', kind: 'number', label: 'Grosor (px)', min: 1, max: 10, step: 1 },
    {
      key: 'style',
      kind: 'select',
      label: 'Estilo de línea',
      options: [
        { value: 'solid', label: 'Continua' },
        { value: 'dashed', label: 'Discontinua (guiones)' },
        { value: 'dotted', label: 'Punteada (puntos)' },
        { value: 'double', label: 'Doble (dos líneas)' },
        { value: 'gradient', label: 'Degradado (se desvanece)' },
        { value: 'wave', label: 'Onda SVG (ornamento)' },
      ],
    },
    { key: 'color', kind: 'color', label: 'Color de la línea (opcional)' },
    { key: 'animated', kind: 'checkbox', label: 'Animado (brillo que cruza)' },
  ],
  spacer: [
    {
      key: 'size',
      kind: 'select',
      label: 'Tamaño del hueco',
      hint: 'Cuánto espacio vacío deja este separador entre los bloques.',
      options: [
        { value: 'xs', label: 'Muy pequeña (XS)' },
        { value: 'sm', label: 'Pequeña (SM)' },
        { value: 'md', label: 'Media (MD)' },
        { value: 'lg', label: 'Grande (LG)' },
        { value: 'xl', label: 'Muy grande (XL)' },
        { value: 'xxl', label: 'Enorme (XXL)' },
      ],
    },
  ],
  contactForm: [
    { key: 'namePlaceholder', kind: 'text', label: 'Texto del campo nombre' },
    { key: 'emailPlaceholder', kind: 'text', label: 'Texto del campo email' },
    { key: 'messagePlaceholder', kind: 'text', label: 'Texto del campo mensaje' },
    { key: 'buttonText', kind: 'text', label: 'Texto del botón' },
    {
      key: 'successMessage',
      kind: 'textarea',
      label: 'Mensaje tras enviar',
      rows: 2,
      hint: 'Sin servidor: el formulario simula el envío y muestra este mensaje.',
    },
  ],
  countdown: [
    {
      key: 'target',
      kind: 'text',
      label: 'Fecha objetivo',
      placeholder: '2026-12-31T23:59',
      hint: 'Formato fecha y hora locales (AAAA-MM-DDTHH:mm).',
    },
    {
      key: 'label',
      kind: 'text',
      label: 'Texto superior (opcional)',
      placeholder: 'La oferta termina en',
    },
    { key: 'expiredText', kind: 'text', label: 'Texto al llegar la fecha' },
  ],
  progressBar: [
    { key: 'label', kind: 'text', label: 'Etiqueta', placeholder: 'Progreso del curso' },
    {
      key: 'value',
      kind: 'number',
      label: 'Valor (%)',
      min: 0,
      max: 100,
      hint: 'Porcentaje completado de la barra.',
    },
    { key: 'showValue', kind: 'checkbox', label: 'Mostrar el porcentaje' },
    {
      key: 'tone',
      kind: 'select',
      label: 'Color',
      options: [
        { value: 'primary', label: 'Primario' },
        { value: 'success', label: 'Verde (éxito)' },
        { value: 'warning', label: 'Ámbar (aviso)' },
        { value: 'error', label: 'Rojo (error)' },
      ],
    },
  ],
  callout: [
    {
      key: 'tone',
      kind: 'select',
      label: 'Tipo de aviso',
      options: [
        { value: 'info', label: 'Información' },
        { value: 'success', label: 'Éxito' },
        { value: 'warning', label: 'Aviso' },
        { value: 'error', label: 'Error' },
      ],
    },
    { key: 'title', kind: 'text', label: 'Título (opcional)' },
    { key: 'text', kind: 'textarea', label: 'Mensaje', rows: 3 },
  ],
  rating: [
    { key: 'value', kind: 'number', label: 'Estrellas (0-5)', min: 0, max: 5, step: 1 },
    {
      key: 'label',
      kind: 'text',
      label: 'Texto al lado (opcional)',
      placeholder: '120 reseñas',
    },
  ],
  figure: [
    { key: 'src', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    { key: 'caption', kind: 'text', label: 'Pie de foto (opcional)' },
    {
      key: 'ratio',
      kind: 'select',
      label: 'Relación de aspecto',
      options: [
        { value: 'auto', label: 'Auto' },
        { value: '1:1', label: 'Cuadrada (1:1)' },
        { value: '4:3', label: 'Clásica (4:3)' },
        { value: '16:9', label: 'Panorámica (16:9)' },
        { value: '3:4', label: 'Vertical (3:4)' },
        { value: '21:9', label: 'Cinema (21:9)' },
      ],
    },
    {
      key: 'radius',
      kind: 'select',
      label: 'Esquinas',
      options: [
        { value: 'none', label: 'Rectas' },
        { value: 'sm', label: 'Poco redondeadas' },
        { value: 'md', label: 'Redondeadas' },
        { value: 'lg', label: 'Muy redondeadas' },
        { value: 'pill', label: 'Tipo píldora' },
      ],
    },
  ],
  productCard: [
    { key: 'image', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'name', kind: 'text', label: 'Nombre del producto' },
    { key: 'price', kind: 'text', label: 'Precio', placeholder: '59' },
    { key: 'currency', kind: 'text', label: 'Símbolo de moneda', placeholder: '€' },
    { key: 'badge', kind: 'text', label: 'Etiqueta (opcional)', placeholder: 'Nuevo' },
    { key: 'href', kind: 'text', label: 'Enlace del nombre (opcional)' },
    {
      key: 'button',
      kind: 'optional-object',
      label: 'Botón de compra',
      create: () => ({
        id: newId('cta'),
        label: 'Añadir al carrito',
        href: '#',
        variant: 'solid',
      }),
      fields: BUTTON_ITEM_FIELDS,
    },
  ],
  teamMemberCard: [
    { key: 'avatar', kind: 'text', label: 'URL del avatar', upload: true },
    { key: 'name', kind: 'text', label: 'Nombre' },
    { key: 'role', kind: 'text', label: 'Cargo (opcional)' },
    {
      key: 'social',
      kind: 'list',
      label: 'Redes sociales',
      addLabel: 'Añadir red',
      maxItems: 4,
      createItem: () => ({ platform: 'github', href: 'https://github.com/' }),
      itemFields: [
        {
          key: 'platform',
          kind: 'select',
          label: 'Red',
          options: SOCIAL_PLATFORMS.map((platform) => ({ value: platform, label: platform })),
        },
        { key: 'href', kind: 'text', label: 'Enlace' },
      ],
    },
  ],
  blogPostCard: [
    { key: 'image', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'date', kind: 'text', label: 'Fecha', placeholder: '12 dic 2026' },
    { key: 'title', kind: 'text', label: 'Título' },
    { key: 'excerpt', kind: 'textarea', label: 'Extracto (opcional)', rows: 3 },
    { key: 'href', kind: 'text', label: 'Enlace al artículo' },
  ],
  marquee: [
    { key: 'text', kind: 'text', label: 'Texto', placeholder: 'Envío gratis · Devoluciones' },
    {
      key: 'speed',
      kind: 'number',
      label: 'Duración del ciclo (segundos)',
      min: 4,
      max: 60,
      hint: 'Menor número = marquesina más rápida.',
    },
  ],
  avatar: [
    { key: 'src', kind: 'text', label: 'URL del avatar', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    { key: 'name', kind: 'text', label: 'Nombre (opcional)' },
    { key: 'role', kind: 'text', label: 'Cargo (opcional)' },
    {
      key: 'size',
      kind: 'select',
      label: 'Tamaño',
      options: [
        { value: 'sm', label: 'Pequeño' },
        { value: 'md', label: 'Mediano' },
        { value: 'lg', label: 'Grande' },
      ],
    },
  ],
  imageCard: [
    { key: 'image', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'title', kind: 'text', label: 'Título' },
    { key: 'text', kind: 'textarea', label: 'Texto (opcional)', rows: 3 },
    { key: 'badge', kind: 'text', label: 'Etiqueta (opcional)' },
    { key: 'href', kind: 'text', label: 'Enlace (opcional)' },
    {
      key: 'ratio',
      kind: 'select',
      label: 'Relación de aspecto',
      options: [
        { value: '1:1', label: 'Cuadrada (1:1)' },
        { value: '4:3', label: 'Clásica (4:3)' },
        { value: '16:9', label: 'Panorámica (16:9)' },
        { value: '3:4', label: 'Vertical (3:4)' },
      ],
    },
  ],
  steps: [
    { key: 'numbered', kind: 'checkbox', label: 'Mostrar los números' },
    {
      key: 'items',
      kind: 'list',
      label: 'Pasos',
      addLabel: 'Añadir paso',
      maxItems: 6,
      createItem: () => ({ title: 'Nuevo paso', text: 'Describe este paso.' }),
      itemFields: [
        { key: 'title', kind: 'text', label: 'Título' },
        { key: 'text', kind: 'textarea', label: 'Descripción (opcional)', rows: 2 },
      ],
    },
  ],
  video: [
    { key: 'src', kind: 'text', label: 'URL del vídeo (MP4/WebM)' },
    { key: 'poster', kind: 'text', label: 'Imagen de portada (opcional)', upload: true },
    { key: 'controls', kind: 'checkbox', label: 'Mostrar los controles' },
    {
      key: 'scrub',
      kind: 'checkbox',
      label: 'Reproducir con el scroll (scroll-cámara)',
    },
    { key: 'label', kind: 'text', label: 'Pie de vídeo (opcional)' },
  ],
  masonry: [
    {
      key: 'columns',
      kind: 'select',
      label: 'Columnas',
      options: [
        { value: '2', label: '2 columnas' },
        { value: '3', label: '3 columnas' },
        { value: '4', label: '4 columnas' },
      ],
    },
    {
      key: 'radius',
      kind: 'select',
      label: 'Esquinas',
      options: [
        { value: 'none', label: 'Rectas' },
        { value: 'sm', label: 'Poco redondeadas' },
        { value: 'md', label: 'Redondeadas' },
        { value: 'lg', label: 'Muy redondeadas' },
        { value: 'pill', label: 'Tipo píldora' },
      ],
    },
    {
      key: 'images',
      kind: 'list',
      label: 'Imágenes',
      addLabel: 'Añadir imagen',
      maxItems: 12,
      createItem: () => ({ src: 'https://placehold.co/600x800', alt: 'Foto' }),
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
      ],
    },
  ],
  flipCard: [
    { key: 'frontTitle', kind: 'text', label: 'Título (anverso)' },
    { key: 'frontIcon', kind: 'text', label: 'Icono (opcional)', placeholder: '💡' },
    { key: 'backText', kind: 'textarea', label: 'Texto (dorso)', rows: 4 },
    { key: 'backLabel', kind: 'text', label: 'Etiqueta del dorso (opcional)' },
  ],
  tabs: [
    {
      key: 'items',
      kind: 'list',
      label: 'Pestañas',
      addLabel: 'Añadir pestaña',
      maxItems: 5,
      createItem: () => ({ label: 'Nueva pestaña', text: 'Contenido de esta pestaña.' }),
      itemFields: [
        { key: 'label', kind: 'text', label: 'Pestaña' },
        { key: 'title', kind: 'text', label: 'Título del panel (opcional)' },
        { key: 'text', kind: 'textarea', label: 'Contenido', rows: 4 },
      ],
    },
  ],
  hoverRevealCard: [
    { key: 'image', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    { key: 'title', kind: 'text', label: 'Título' },
    { key: 'text', kind: 'textarea', label: 'Texto revelado', rows: 3 },
    { key: 'href', kind: 'text', label: 'Enlace (opcional)' },
    {
      key: 'ratio',
      kind: 'select',
      label: 'Relación de aspecto',
      options: [
        { value: '1:1', label: 'Cuadrada (1:1)' },
        { value: '4:3', label: 'Clásica (4:3)' },
        { value: '16:9', label: 'Panorámica (16:9)' },
      ],
    },
  ],
  breadcrumbs: [
    {
      key: 'items',
      kind: 'list',
      label: 'Miga de pan',
      addLabel: 'Añadir nivel',
      maxItems: 6,
      createItem: () => ({ label: 'Nivel', href: '#' }),
      itemFields: [
        { key: 'label', kind: 'text', label: 'Texto' },
        { key: 'href', kind: 'text', label: 'Destino' },
      ],
    },
  ],
  cardCarousel: [
    {
      key: 'items',
      kind: 'list',
      label: 'Tarjetas del carrusel',
      addLabel: 'Añadir tarjeta',
      maxItems: 6,
      hint: 'Los campos son los del testimonio (el caso más habitual); el tipo de cada tarjeta se respeta al renderizar.',
      createItem: () => createDefaultComponent('testimonialCard'),
      itemFields: [
        { key: 'quote', kind: 'textarea', label: 'Cita', rows: 3 },
        { key: 'author', kind: 'text', label: 'Autor' },
        { key: 'role', kind: 'text', label: 'Cargo' },
        { key: 'avatarUrl', kind: 'text', label: 'URL del avatar' },
        { key: 'rating', kind: 'number', label: 'Valoración (0-5)', min: 0, max: 5, step: 1 },
      ],
    },
  ],
  searchBar: [
    { key: 'placeholder', kind: 'text', label: 'Texto de ayuda' },
    { key: 'buttonText', kind: 'text', label: 'Texto del botón' },
    {
      key: 'action',
      kind: 'text',
      label: 'Destino de la búsqueda',
      hint: 'URL que recibe ?q=… (una página de resultados o tu buscador).',
    },
  ],
  comparisonTable: [
    {
      key: 'plans',
      kind: 'list',
      label: 'Planes',
      addLabel: 'Añadir plan',
      maxItems: 4,
      createItem: () => ({ name: 'Nuevo plan', price: '0 €' }),
      itemFields: [
        { key: 'name', kind: 'text', label: 'Nombre' },
        { key: 'price', kind: 'text', label: 'Precio' },
        { key: 'highlight', kind: 'checkbox', label: 'Destacado' },
      ],
    },
    {
      key: 'features',
      kind: 'list',
      label: 'Funciones',
      addLabel: 'Añadir función',
      maxItems: 12,
      hint: 'Cada función lleva un valor por plan, en el mismo orden (✓, ✗ o texto).',
      createItem: () => ({ label: 'Nueva función', values: ['✓', '✗'] }),
      itemFields: [
        { key: 'label', kind: 'text', label: 'Función' },
        {
          key: 'values',
          kind: 'list',
          label: 'Valores (uno por plan)',
          itemKind: 'text',
          itemFields: [{ key: 'value', kind: 'text', label: 'Valor' }],
          createItem: () => '✓',
          addLabel: 'Añadir valor',
          maxItems: 4,
        },
      ],
    },
  ],
  tiltCard: [
    { key: 'image', kind: 'text', label: 'URL de la imagen (opcional)', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    { key: 'title', kind: 'text', label: 'Título' },
    { key: 'text', kind: 'textarea', label: 'Texto', rows: 3 },
    { key: 'href', kind: 'text', label: 'Enlace (opcional)' },
    {
      key: 'intensity',
      kind: 'number',
      label: 'Intensidad del giro (0.2-1)',
      min: 0.2,
      max: 1,
      step: 0.1,
    },
  ],
  kicker: [
    { key: 'text', kind: 'text', label: 'Texto', placeholder: 'Novedades' },
    {
      key: 'align',
      kind: 'select',
      label: 'Alineación',
      options: [
        { value: 'left', label: 'Izquierda' },
        { value: 'center', label: 'Centro' },
        { value: 'right', label: 'Derecha' },
      ],
    },
    {
      key: 'tone',
      kind: 'select',
      label: 'Tono',
      options: [
        { value: 'primary', label: 'Primario' },
        { value: 'default', label: 'Normal' },
        { value: 'muted', label: 'Atenuado' },
        { value: 'inverse', label: 'Inverso (sobre fondo oscuro)' },
      ],
    },
    { key: 'color', kind: 'text', label: 'Color personalizado (opcional)' },
  ],
  collage: [
    {
      key: 'images',
      kind: 'list',
      label: 'Piezas del collage',
      addLabel: 'Añadir pieza',
      maxItems: 5,
      hint: 'Cada pieza se esparce en su slot, con su rotación y su profundidad de parallax.',
      createItem: () => ({
        src: 'https://placehold.co/400x400',
        alt: 'Pieza del collage',
        rotation: -4,
        depth: 0.6,
      }),
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL de la imagen', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
        { key: 'rotation', kind: 'number', label: 'Rotación (grados)', min: -20, max: 20, step: 1 },
        { key: 'depth', kind: 'number', label: 'Profundidad (0.2-1)', min: 0.2, max: 1, step: 0.1 },
      ],
    },
  ],
  frameSequence: [
    {
      key: 'frames',
      kind: 'list',
      label: 'Fotogramas (en orden)',
      addLabel: 'Añadir fotograma',
      maxItems: 30,
      hint: 'La secuencia que el scroll reproducirá; en HTML plano se queda en el primero.',
      createItem: () => ({ src: 'https://placehold.co/1600x900?text=Frame' }),
      itemFields: [{ key: 'src', kind: 'text', label: 'URL del fotograma', upload: true }],
    },
    {
      key: 'scrollLength',
      kind: 'number',
      label: 'Longitud de scroll (viewports)',
      min: 2,
      max: 8,
      step: 1,
    },
    { key: 'label', kind: 'text', label: 'Pie (opcional)' },
  ],
  spiralGallery: [
    {
      key: 'images',
      kind: 'list',
      label: 'Imágenes de la espiral',
      addLabel: 'Añadir imagen',
      maxItems: 8,
      hint: 'De3 a8 piezas: se esparcen solas a lo largo de la espiral.',
      createItem: () => ({ src: 'https://placehold.co/400x400', alt: 'Pieza de la espiral' }),
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL de la imagen', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
      ],
    },
  ],
  mediaRibbon: [
    {
      key: 'items',
      kind: 'list',
      label: 'Elementos de la cinta',
      addLabel: 'Añadir elemento',
      maxItems: 12,
      hint: 'Imágenes y vídeos en bucle infinito; al pasar el ratón se pausa.',
      createItem: () => ({ src: 'https://placehold.co/600x400', alt: 'Elemento de la cinta' }),
      itemFields: [
        { key: 'src', kind: 'text', label: 'URL (imagen o vídeo MP4/WebM)', upload: true },
        { key: 'alt', kind: 'text', label: 'Texto alternativo' },
        { key: 'video', kind: 'checkbox', label: 'Es un vídeo' },
      ],
    },
    {
      key: 'speed',
      kind: 'number',
      label: 'Velocidad (0.2 lenta …2 rápida)',
      min: 0.2,
      max: 2,
      step: 0.1,
    },
  ],
  particlePortrait: [
    { key: 'src', kind: 'text', label: 'URL de la imagen', upload: true },
    { key: 'alt', kind: 'text', label: 'Texto alternativo' },
    {
      key: 'density',
      kind: 'number',
      label: 'Partículas (300-4000)',
      min: 300,
      max: 4000,
      step: 100,
    },
  ],
  hoverPreview: [
    {
      key: 'items',
      kind: 'list',
      label: 'Enlaces de la lista',
      addLabel: 'Añadir enlace',
      maxItems: 8,
      hint: 'Cada enlace muestra su imagen en una caja flotante que sigue al puntero.',
      createItem: () => ({
        label: 'Proyecto',
        href: '#',
        image: 'https://placehold.co/640x480',
      }),
      itemFields: [
        { key: 'label', kind: 'text', label: 'Texto' },
        { key: 'href', kind: 'text', label: 'Enlace', placeholder: '#' },
        { key: 'image', kind: 'text', label: 'URL de la imagen', upload: true },
        { key: 'hint', kind: 'text', label: 'Nota (opcional)' },
      ],
    },
  ],
};

// ── Path utilities (supports `a.b` and `a[0].b`) ─────────────────────────────

type Draft = Record<string, unknown>;

function parsePath(path: string): Array<string | number> {
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean)
    .map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
}

/** Returns a deep copy of `target` with `path` set to `value`. */
export function setPath(target: unknown, path: string, value: unknown): unknown {
  const draft = structuredClone(target) as Draft;
  const segments = parsePath(path);
  let cursor: Draft = draft;

  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]!;
    const next = segments[index + 1]!;
    const current = cursor[segment];
    if (current == null || typeof current !== 'object') {
      cursor[segment] = typeof next === 'number' ? [] : {};
    }
    cursor = cursor[segment] as Draft;
  }

  const last = segments[segments.length - 1]!;
  cursor[last] = value;
  return draft;
}

/** Reads a value from a target using a `a.b[0].c` path. */
export function getPath(target: unknown, path: string): unknown {
  let cursor: unknown = target;
  for (const segment of parsePath(path)) {
    if (cursor == null || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Draft)[segment as string | number];
  }
  return cursor;
}

// ── Ids and default instances ────────────────────────────────────────────────

let idCounter = 0;

/** Kebab-case unique id, valid for the DesignSpec schema. */
export function newId(prefix: string): string {
  idCounter += 1;
  const suffix = Math.random().toString(36).slice(2, 7);
  // 'buttonGroup' → 'button-group' (los ids deben ser kebab-case).
  const kebabPrefix = prefix
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .toLowerCase();
  return `${kebabPrefix}-${idCounter}-${suffix}`;
}

/**
 * Regenerates every `id` found in a cloned subtree (deep). Duplicating a
 * section without this fails the global-uniqueness check of parseDesignSpec
 * (nested ids like the buttons of a buttonGroup also count) and the reducer
 * would reject the mutation silently — the classic "the button does nothing".
 */
export function reassignIds(node: unknown): void {
  if (Array.isArray(node)) {
    for (const item of node) reassignIds(item);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;
  if (typeof record.id === 'string') {
    const prefix = typeof record.type === 'string' ? (record.type as string) : 'pieza';
    record.id = newId(prefix);
  }
  for (const value of Object.values(record)) reassignIds(value);
}

/** Creates a filled-in instance of any component type (for "add component"). */
export function createDefaultComponent(type: ComponentType): ComponentSpec {
  const id = newId(type);
  const base = { type, id } as Record<string, unknown>;

  const presets: Record<string, Record<string, unknown>> = {
    heading: { level: 2, text: 'Nuevo título' },
    text: { text: 'Escribe aquí el texto de esta sección.' },
    buttonGroup: {
      buttons: [{ id: newId('boton'), label: 'Acción', href: '#', variant: 'solid' }],
    },
    badge: { label: 'Nuevo' },
    image: { src: 'https://placehold.co/800x500', alt: 'Imagen' },
    featureCard: { title: 'Nueva característica', text: 'Describe el beneficio aquí.' },
    pricingCard: { planName: 'Plan', price: '19', features: ['Ventaja'] },
    testimonialCard: { quote: 'Una cita de ejemplo.', author: 'Autor' },
    stat: { value: '100', label: 'Etiqueta' },
    featureList: { items: [{ title: 'Elemento', text: 'Descripción' }] },
    faqList: { items: [{ question: '¿Pregunta?', answer: 'Respuesta.' }] },
    logoCloud: { logos: [{ src: 'https://placehold.co/120x40', alt: 'Logo' }] },
    carousel: { slides: [{ src: 'https://placehold.co/800x450', alt: 'Diapositiva' }] },
    divider: {},
    spacer: {},
    contactForm: {},
    countdown: { target: inDays(7) },
    progressBar: { label: 'Progreso', value: 65 },
    callout: { tone: 'info', text: 'Escribe aquí el aviso que quieras destacar.' },
    rating: { value: 5 },
    figure: { src: 'https://placehold.co/800x600', alt: 'Imagen con pie' },
    productCard: {
      image: 'https://placehold.co/600x450',
      name: 'Producto',
      price: '29',
      badge: 'Nuevo',
    },
    teamMemberCard: { avatar: 'https://placehold.co/200x200', name: 'Nombre' },
    blogPostCard: {
      image: 'https://placehold.co/800x450',
      date: '12 dic 2026',
      title: 'Título del artículo',
    },
    marquee: { text: 'Novedades · Envío gratis · Devoluciones en30 días' },
    avatar: { src: 'https://placehold.co/200x200', name: 'Nombre' },
    imageCard: { image: 'https://placehold.co/800x600', title: 'Título de la tarjeta' },
    steps: { items: [{ title: 'Paso uno', text: 'Describe el paso.' }] },
    video: { src: 'https://example.com/video.mp4' },
    masonry: { images: [{ src: 'https://placehold.co/600x800', alt: 'Foto' }] },
    flipCard: { frontTitle: 'Anverso', backText: 'Este es el dorso de la tarjeta.' },
    tabs: {
      items: [
        { label: 'Pestaña uno', text: 'Contenido de la primera pestaña.' },
        { label: 'Pestaña dos', text: 'Contenido de la segunda pestaña.' },
      ],
    },
    hoverRevealCard: {
      image: 'https://placehold.co/800x600',
      title: 'Título que se revela',
      text: 'Pasa el ratón (o enfoca con el tabulador) para ver este texto.',
    },
    breadcrumbs: {
      items: [
        { label: 'Inicio', href: '/' },
        { label: 'Página actual', href: '#' },
      ],
    },
    cardCarousel: {
      items: [
        {
          type: 'testimonialCard',
          id: newId('testimonio'),
          quote: 'Opinión de ejemplo para el carrusel.',
          author: 'Autor',
          rating: 5,
        },
      ],
    },
    searchBar: {},
    comparisonTable: {
      plans: [
        { name: 'Básico', price: '0 €' },
        { name: 'Pro', price: '19 €/mes', highlight: true },
      ],
      features: [
        { label: 'Proyectos', values: ['1', 'Ilimitados'] },
        { label: 'Soporte por email', values: ['✓', '✓'] },
        { label: 'Exportación sin marca', values: ['✗', '✓'] },
      ],
    },
    tiltCard: {
      image: 'https://placehold.co/800x450',
      alt: 'Imagen de la tarjeta',
      title: 'Tarjeta inclinada',
      text: 'Gira hacia el puntero en 3D al pasar el ratón.',
    },
    kicker: { text: 'Novedades' },
    collage: {
      images: [
        { src: 'https://placehold.co/400x400', alt: 'Recorte 1', rotation: -6, depth: 0.8 },
        { src: 'https://placehold.co/400x400', alt: 'Recorte 2', rotation: 4, depth: 0.5 },
        { src: 'https://placehold.co/400x400', alt: 'Recorte 3', rotation: -2, depth: 0.7 },
        { src: 'https://placehold.co/400x400', alt: 'Recorte 4', rotation: 6, depth: 0.4 },
      ],
    },
    frameSequence: {
      frames: [
        { src: 'https://placehold.co/1600x900?text=Frame+1' },
        { src: 'https://placehold.co/1600x900?text=Frame+2' },
      ],
      scrollLength: 4,
    },
    spiralGallery: {
      images: [
        { src: 'https://placehold.co/400x400', alt: 'Pieza1' },
        { src: 'https://placehold.co/400x400', alt: 'Pieza2' },
        { src: 'https://placehold.co/400x400', alt: 'Pieza3' },
      ],
    },
    mediaRibbon: {
      items: [
        { src: 'https://placehold.co/600x400', alt: 'Fotograma A' },
        { src: 'https://placehold.co/600x400', alt: 'Fotograma B' },
      ],
    },
    particlePortrait: {
      src: 'https://placehold.co/800x800',
      alt: 'Retrato',
    },
    hoverPreview: {
      items: [
        { label: 'Proyecto uno', href: '#', image: 'https://placehold.co/640x480' },
        { label: 'Proyecto dos', href: '#', image: 'https://placehold.co/640x480' },
      ],
    },
  };

  return { ...base, ...presets[type] } as unknown as ComponentSpec;
}

/** Local 'YYYY-MM-DDTHH:mm' `days` days from now (countdown default target). */
export function inDays(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
