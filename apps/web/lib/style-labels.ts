/**
 * Etiquetas de los presets de estilo visual (capa de acabado sobre la
 * paleta): las comparten el panel de propiedades y la galería inicial.
 */
export const STYLE_LABELS: Record<string, string> = {
  clean: 'Limpio (sin cambios)',
  vintage: 'Vintage — versalitas de los70 y fotos viradas',
  cyberpunk: 'Cyberpunk — esquinas vivas y halo de neón',
  brutalist: 'Brutalista — sombras planas y radios a cero',
  y2k: 'Y2K — cromo líquido y esquinas burbuja',
  vaporwave: 'Vaporwave — degradados verticales y mayúsculas anchas',
  synthwave: 'Synthwave — cromo itálico con halo de neón',
  artdeco: 'Art Déco — versalitas con filete fino',
  swiss: 'Suizo — titulares compactos, graves y equilibrados',
  memphis: 'Memphis — sombras planas con los colores de tu paleta',
  riso: 'Risograph — grano de imprenta y fotos planas',
  glitch: 'Glitch — aberración cromática en los titulares',
  gothic: 'Gótico — serif en versalitas pequeñas',
  glass: 'Glass — superficies translúcidas con desenfoque',
  aero: 'Frutiger Aero — esquinas burbuja y brillos suaves',
  webcore: 'Web retro90s — Times, esquinas a cero y enlaces subrayados',
  minimalism: 'Minimalismo — aire, sombras mínimas y titulares ligeros',
  maximalism: 'Maximalismo — sombras apiladas, bordes duros y titulares densos',
  futuristic: 'Futurista — esquinas a cero, tracking ancho y halo holográfico',
  'vector-art': 'Arte vectorial — contornos negros duros y fotos planas y saturadas',
  'collage-art': 'Collage — piezas rotadas y pegadas con sombra de papel',
  'pop-art': 'Pop art — trama halftone, contornos duros y sombras de cómic',
  clay: 'Clay — volumen suave, radios muy redondos y rebajes interiores',
  'pixel-art': 'Pixel art — imágenes pixeladas, monoespaciada y sombras de bloque',
  editorial: 'Editorial — serif de revista con filete bajo los titulares',
  surreal: 'Surreal — titulares torcidos, fotos viradas y tarjetas orgánicas',
  bohemian: 'Bohemio — bordes punteados, serif en cursiva y radios suaves',
  victorian: 'Victoriano — doble filete, versalitas ornamentadas y lomo de libro',
  graffiti: 'Graffiti — etiquetas torcidas con sombra de aerosol y bordes irregular',
  aurora: 'Aurora — titulares en degradado boreal y sombras con brillo de color',
  handwritten: 'Manuscrito — letra casual en todo el documento y guiños informales',
  'neon-punk': 'Neon punk — grafiti de cómic con halo de neón y trama halftone',
  'ligne-claire': 'Ligne claire — contornos negros uniformes y todo plano',
  'graphic-noir': 'Graphic noir — siluetas, paneles inclinados y condensada dura',
  superflat: 'Superflat — contornos gruesos, formas redondas y trama de puntos',
  'cartoon-modern': 'Cartoon modern — cartel de los60 con tinta y rotación',
  constructivism: 'Constructivismo — tipografía en bloque con filete de acento',
  caricature: 'Caricatura — proporciones exageradas y sombra de tinta',
  anime: 'Anime — contorno de tinta, diagonales de velocidad y trama manga',
};

/**
 * Nombre corto del estilo para chips y listas compactas: la parte antes
 * del guion largo (p. ej. "Pop art — trama halftone…" → "Pop art").
 */
export function styleShortLabel(style: string): string {
  return (STYLE_LABELS[style] ?? style).split('—')[0]!.trim();
}
