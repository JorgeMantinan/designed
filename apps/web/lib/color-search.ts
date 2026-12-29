import { PALETTES, hexToRgb } from '@designed/palettes';
import type { Palette } from '@designed/palettes';

/**
 * Búsqueda de paletas por TONO (arcoíris): chips con los tonos reales del
 * catálogo, filtro por proximidad de matiz y orden de más a menos cercano.
 * Todo puro y testeable — la UI solo pinta el resultado.
 */

export interface Hsl {
  /** Matiz0-360 (0 = rojo). */
  h: number;
  /** Saturación0-1. */
  s: number;
  /** Luminosidad0-1. */
  l: number;
}

/** Chip representativo de un tono del catálogo. */
export interface ToneChip {
  /** Nombre corto en español (rojo, naranja, azul…). */
  name: string;
  /** Color representativo (el más saturado del grupo). */
  hex: string;
  hsl: Hsl;
  /** Los neutros se filtran por luminosidad en vez de matiz. */
  neutral: boolean;
}

/** Conversión hex → HSL (mismo contrato que hexToRgb: #RGB/#RRGGBB/#RRGGBBAA). */
export function hexToHsl(hex: string): Hsl {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  return { h, s, l };
}

/** Nombre español del tono para un matiz/saturación dados. */
export function toneName(hsl: Hsl): string {
  // Casi-blancos/oscuros: HSL infla la saturación cerca de l=0/1 (el
  // denominador tiende a0), así que la luminosidad manda primero.
  if (hsl.l > 0.95) return 'blanco';
  if (hsl.l < 0.05) return 'negro';
  if (hsl.s < 0.14) return hsl.l < 0.2 ? 'negro' : hsl.l > 0.86 ? 'blanco' : 'gris';
  const { h } = hsl;
  if (h < 15) return 'rojo';
  if (h < 40) return 'naranja';
  if (h < 65) return 'amarillo';
  if (h < 85) return 'lima';
  if (h < 150) return 'verde';
  if (h < 180) return 'turquesa';
  if (h < 200) return 'cian';
  if (h < 245) return 'azul';
  if (h < 270) return 'índigo';
  if (h < 295) return 'violeta';
  if (h < 330) return 'magenta';
  if (h < 345) return 'rosa';
  return 'rojo'; //345-360 cierra el círculo con0-15
}

/** Distancia circular entre dos matizies (0-180 grados). */
function hueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/** Colores "cromáticos" de una paleta (los que llevan tono propio). */
function chromaticColors(palette: Palette): string[] {
  const { primary, secondary, accent } = palette.colors;
  return [primary, secondary, accent];
}

/**
 * Chips de tono del catálogo: uno por nombre (rojo, naranja…), con el color
 * MÁS saturado del grupo como representativo. Los neutros (negro/gris/
 * blanco) salen de fondos y superficies. Orden arcoíris + neutros al final.
 */
export function toneChips(palettes: readonly Palette[] = PALETTES): ToneChip[] {
  const byName = new Map<string, ToneChip>();

  const offer = (hex: string): void => {
    const hsl = hexToHsl(hex);
    const name = toneName(hsl);
    const neutral = name === 'negro' || name === 'gris' || name === 'blanco';
    const chip = byName.get(name);
    if (!chip) {
      byName.set(name, { name, hex, hsl, neutral });
      return;
    }
    // Representativo: el más saturado (o para neutros, el más extremo).
    if (neutral ? Math.abs(hsl.l - 0.5) > Math.abs(chip.hsl.l - 0.5) : hsl.s > chip.hsl.s) {
      byName.set(name, { name, hex, hsl, neutral });
    }
  };

  for (const palette of palettes) {
    for (const hex of chromaticColors(palette)) offer(hex);
    offer(palette.colors.background);
    offer(palette.colors.surface);
  }

  const neutrals = ['negro', 'gris', 'blanco'];
  return [...byName.values()].sort((a, b) => {
    if (a.neutral !== b.neutral) return a.neutral ? 1 : -1;
    if (a.neutral && b.neutral) return neutrals.indexOf(a.name) - neutrals.indexOf(b.name);
    return a.hsl.h - b.hsl.h;
  });
}

/**
 * Paletas que CONTIENEN el tono del chip, ordenadas de más a menos
 * cercanas al tono pedido (el orden arcoíris que pidió el usuario).
 *
 * - Cromático: algún color con el matiz dentro de ±22° y saturación
 *   suficiente (los grises no matchean "rojo").
 * - Neutro: fondos/superficies con saturación baja y luminosidad
 *   parecida a la del chip.
 */
export function palettesByTone(palettes: readonly Palette[], chip: ToneChip): Palette[] {
  const scored: Array<{ palette: Palette; distance: number }> = [];

  for (const palette of palettes) {
    let best = Infinity;
    if (chip.neutral) {
      const candidates = [palette.colors.background, palette.colors.surface];
      for (const hex of candidates) {
        const hsl = hexToHsl(hex);
        const name = toneName(hsl);
        // El fondo debe ser realmente neutro (no un azul claro "casi blanco").
        if (name !== 'negro' && name !== 'gris' && name !== 'blanco') continue;
        const distance = Math.abs(hsl.l - chip.hsl.l);
        if (distance < best) best = distance;
      }
      // Umbral: luminosidad muy parecida (0.3 = fondo blanco vs gris oscuro queda fuera).
      if (best <= 0.3) scored.push({ palette, distance: best });
    } else {
      for (const hex of chromaticColors(palette)) {
        const hsl = hexToHsl(hex);
        if (hsl.s < 0.18) continue; // sin tono propio no cuenta
        const distance = hueDistance(hsl.h, chip.hsl.h);
        if (distance < best) best = distance;
      }
      // ±22° de matiz: misma familia de tono sin mezclar rojo con naranja lejano.
      if (best <= 22) scored.push({ palette, distance: best });
    }
  }

  return scored.sort((a, b) => a.distance - b.distance).map((entry) => entry.palette);
}
