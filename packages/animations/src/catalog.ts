import { ENTRANCE_ANIMATION_TYPES, HOVER_ANIMATION_TYPES } from '@designed/schema';
import type { InteractiveBackgroundEffect } from '@designed/schema';

/**
 * Animation catalog: human-readable metadata for the builder's picker UI.
 *
 * Every entrance/hover type of the schema and every interactive background
 * effect has exactly one entry here (enforced by tests), with the Spanish
 * label and description shown to the user.
 */

export type CatalogFamily = 'entrance' | 'hover';

export interface AnimationCatalogEntry {
  /** Matches the schema enum value (e.g. 'slide-up'). */
  id: string;
  family: CatalogFamily;
  /** Display name (Spanish). */
  name: string;
  /** One-line explanation shown under the preview. */
  description: string;
}

export const ANIMATION_CATALOG: readonly AnimationCatalogEntry[] = [
  // ── Entradas ───────────────────────────────────────────────────────────────
  {
    id: 'fade-in',
    family: 'entrance',
    name: 'Aparecer',
    description: 'El contenido surge con opacidad.',
  },
  {
    id: 'slide-up',
    family: 'entrance',
    name: 'Deslizar hacia arriba',
    description: 'Entra desde abajo con fundido.',
  },
  {
    id: 'slide-down',
    family: 'entrance',
    name: 'Deslizar hacia abajo',
    description: 'Entra desde arriba con fundido.',
  },
  {
    id: 'slide-left',
    family: 'entrance',
    name: 'Deslizar desde la izquierda',
    description: 'Entra deslizándose desde la izquierda.',
  },
  {
    id: 'slide-right',
    family: 'entrance',
    name: 'Deslizar desde la derecha',
    description: 'Entra deslizándose desde la derecha.',
  },
  {
    id: 'zoom-in',
    family: 'entrance',
    name: 'Zoom de entrada',
    description: 'Crece desde un tamaño ligeramente menor.',
  },
  {
    id: 'blur-in',
    family: 'entrance',
    name: 'Enfoque progresivo',
    description: 'Pasa de desenfocado a nítido.',
  },
  {
    id: 'reveal-up',
    family: 'entrance',
    name: 'Cortina ascendente',
    description: 'Se descubre como una cortina hacia arriba.',
  },
  {
    id: 'flip-in',
    family: 'entrance',
    name: 'Voltereta3D',
    description: 'Gira hacia adelante desde el aire hasta quedar plana.',
  },
  {
    id: 'bounce-in',
    family: 'entrance',
    name: 'Entrada elástica',
    description: 'Llega rebotando de forma alegre y controlada.',
  },
  {
    id: 'typewriter',
    family: 'entrance',
    name: 'Máquina de escribir',
    description: 'El texto se escribe letra a letra con un cursor parpadeante.',
  },
  {
    id: 'zoom-punch',
    family: 'entrance',
    name: 'Golpe de zoom',
    description: 'Entra con un zoom impactado desde el desenfoque, como un plano de cine.',
  },
  {
    id: 'shake',
    family: 'entrance',
    name: 'Temblor de cámara',
    description: 'Aterriza temblando de lado a lado, como una cámara al recibir el impacto.',
  },
  {
    id: 'flash',
    family: 'entrance',
    name: 'Destello',
    description: 'Aparece con un fogonazo sobreexpuesto que se asienta en luz normal.',
  },
  {
    id: 'glitch-in',
    family: 'entrance',
    name: 'Glitch',
    description: 'Aparece en bandas cortadas y saltos, como una señal interferida.',
  },
  {
    id: 'whip-pan',
    family: 'entrance',
    name: 'Paneo rápido',
    description: 'Entra deslizándose a toda velocidad con estela de movimiento.',
  },
  {
    id: 'torn',
    family: 'entrance',
    name: 'Rasgado',
    description: 'Se revela con un borde de papel rasgado que recorre el contenido.',
  },
  {
    id: 'mask-in',
    family: 'entrance',
    name: 'Máscara',
    description: 'Un círculo crece desde el centro y descubre el contenido.',
  },

  // ── Hover ──────────────────────────────────────────────────────────────────
  {
    id: 'none',
    family: 'hover',
    name: 'Sin efecto',
    description: 'Sin animación al pasar el ratón.',
  },
  { id: 'lift', family: 'hover', name: 'Elevación', description: 'La pieza se eleva ligeramente.' },
  { id: 'scale', family: 'hover', name: 'Escala', description: 'Crece de tamaño de forma sutil.' },
  {
    id: 'glow',
    family: 'hover',
    name: 'Resplandor',
    description: 'Emite un halo con el color primario.',
  },
  {
    id: 'tilt',
    family: 'hover',
    name: 'Inclinación 3D',
    description: 'Se inclina en perspectiva.',
  },
  {
    id: 'shine',
    family: 'hover',
    name: 'Destello',
    description: 'Un destello cruza la superficie.',
  },
  {
    id: 'underline',
    family: 'hover',
    name: 'Subrayado creciente',
    description: 'El subrayado crece de izquierda a derecha.',
  },
  {
    id: 'border-draw',
    family: 'hover',
    name: 'Borde de acento',
    description: 'Aparece un contorno con el color de acento.',
  },
  {
    id: 'jelly',
    family: 'hover',
    name: 'Gelatina',
    description: 'Se deforma como gelatina al pasar el ratón.',
  },
  {
    id: 'bounce',
    family: 'hover',
    name: 'Rebote',
    description: 'Da un salto corto y vuelve a su sitio.',
  },
  {
    id: 'magnetic',
    family: 'hover',
    name: 'Magnético',
    description: 'El elemento sigue al puntero con suavidad (la intensidad fija el alcance).',
  },
  {
    id: 'parallax',
    family: 'hover',
    name: 'Parallax de puntero',
    description: 'El contenido se separa en dirección opuesta al puntero al pasar el ratón.',
  },
  {
    id: 'tentacles',
    family: 'hover',
    name: 'Tentáculos',
    description: 'Burbujas orgánicas que se estiran desde el centro hacia el puntero.',
  },
  {
    id: 'liquid',
    family: 'hover',
    name: 'Líquido',
    description: 'El contenido ondea como agua (distorsión SVG) al pasar el ratón.',
  },
  {
    id: 'lens',
    family: 'hover',
    name: 'Ventana de lupa',
    description: 'Una lupa circular sigue al puntero y realza lo que hay debajo.',
  },
];

export interface BackgroundEffectEntry {
  id: InteractiveBackgroundEffect;
  /** Display name (Spanish). */
  name: string;
  /** One-line explanation. */
  description: string;
  /** True when the effect reacts to the pointer position. */
  tracksPointer: boolean;
}

/** The23 interactive backgrounds offered in the builder. */
export const BACKGROUND_EFFECTS: readonly BackgroundEffectEntry[] = [
  {
    id: 'spotlight',
    name: 'Spotlight',
    description: 'Luz suave que sigue al ratón.',
    tracksPointer: true,
  },
  {
    id: 'cursor-follower',
    name: 'Seguidor de cursor',
    description: 'Un orbe luminoso persigue al puntero con suavidad.',
    tracksPointer: true,
  },
  {
    id: 'thermal-trail',
    name: 'Rastro térmico',
    description: 'El puntero deja un rastro de calor que se enfría detrás de él.',
    tracksPointer: true,
  },
  {
    id: 'particles',
    name: 'Partículas',
    description: 'Puntos flotantes ligeros en canvas.',
    tracksPointer: false,
  },
  {
    id: 'dots',
    name: 'Rejilla de puntos',
    description: 'Puntos revelados bajo el ratón.',
    tracksPointer: true,
  },
  {
    id: 'waves',
    name: 'Ondas',
    description: 'Ondas SVG en movimiento perpetuo.',
    tracksPointer: false,
  },
  {
    id: 'retro-grid',
    name: 'Cuadrícula retro',
    description: 'Rejilla synthwave en perspectiva que avanza hacia ti.',
    tracksPointer: false,
  },
  {
    id: 'ripples',
    name: 'Ondas expansivas',
    description: 'Anillos que se expanden desde donde mueves el ratón.',
    tracksPointer: true,
  },
  {
    id: 'rain',
    name: 'Lluvia',
    description: 'Gotas de lluvia cayendo con viento, más gruesas según se acercan.',
    tracksPointer: false,
  },
  {
    id: 'constellation',
    name: 'Constelación',
    description: 'Puntos unidos por líneas que se conectan con tu ratón.',
    tracksPointer: true,
  },
  {
    id: 'grid-glow',
    name: 'Rejilla luminosa',
    description: 'Cuadrados que se encienden y crecen al pasar el ratón.',
    tracksPointer: true,
  },
  {
    id: 'matrix',
    name: 'Lluvia de código',
    description: 'Columnas de caracteres cayendo, estilo Matrix.',
    tracksPointer: false,
  },
  {
    id: 'confetti',
    name: 'Confeti',
    description: 'Tiras de colores cayendo y girando en celebración.',
    tracksPointer: false,
  },
  {
    id: 'snow',
    name: 'Nieve',
    description: 'Copos de nieve cayendo despacio con balanceo.',
    tracksPointer: false,
  },
  {
    id: 'aurora-curtains',
    name: 'Cortinas de luz',
    description: 'Bandas de luz vertical que ondean como una aurora.',
    tracksPointer: false,
  },
  {
    id: 'fire',
    name: 'Llamas',
    description: 'Llamas subiendo y enfriándose desde el borde inferior.',
    tracksPointer: false,
  },
  {
    id: 'sparks',
    name: 'Chispas',
    description: 'Chispas que estallan al mover el ratón por la sección.',
    tracksPointer: true,
  },
  {
    id: 'shooting-stars',
    name: 'Estrellas fugaces',
    description: 'Estrellas cruzando el cielo con estela luminosa.',
    tracksPointer: false,
  },
  {
    id: 'equalizer',
    name: 'Ecualizador',
    description: 'Barras redondeadas que bailan como un visualizador de audio.',
    tracksPointer: false,
  },
  {
    id: 'shapes',
    name: 'Formas flotantes',
    description: 'Triángulos, cuadrados y círculos que flotan y giran.',
    tracksPointer: false,
  },
  {
    id: 'bubbles',
    name: 'Burbujas',
    description: 'Burbujas subiendo con balanceo, como en agua.',
    tracksPointer: false,
  },
  {
    id: 'blobs',
    name: 'Blobs morphing',
    description: 'Manchas de color desenfocadas que se deforman lentamente, como lava.',
    tracksPointer: false,
  },
  {
    id: 'noise',
    name: 'Ruido / grano',
    description: 'Grano fotográfico que parpadea sutilmente sobre el fondo.',
    tracksPointer: false,
  },
];

/** Catalog entries for one family (entrance | hover). */
export function animationsByFamily(family: CatalogFamily): AnimationCatalogEntry[] {
  return ANIMATION_CATALOG.filter((entry) => entry.family === family);
}

/** Looks up one animation entry by its schema id. */
export function getAnimation(id: string): AnimationCatalogEntry | undefined {
  return ANIMATION_CATALOG.find((entry) => entry.id === id);
}

/** Looks up one interactive background effect by id. */
export function getBackgroundEffect(id: string): BackgroundEffectEntry | undefined {
  return BACKGROUND_EFFECTS.find((entry) => entry.id === id);
}

/** Every entrance type declared by the schema (for consistency tests). */
export const SCHEMA_ENTRANCE_TYPES: readonly string[] = ENTRANCE_ANIMATION_TYPES;
/** Every hover type declared by the schema (for consistency tests). */
export const SCHEMA_HOVER_TYPES: readonly string[] = HOVER_ANIMATION_TYPES;
