import { PALETTES } from '@designed/palettes';
import type { Palette } from '@designed/palettes';
import { describe, expect, it } from 'vitest';

import { hexToHsl, palettesByTone, toneChips, toneName } from './color-search';

describe('hexToHsl', () => {
  it('convierte colores primarios conocidos', () => {
    const red = hexToHsl('#FF0000');
    expect(red.h).toBeCloseTo(0, 1);
    expect(red.s).toBeCloseTo(1, 2);
    expect(red.l).toBeCloseTo(0.5, 2);

    const blue = hexToHsl('#0000FF');
    expect(blue.h).toBeCloseTo(240, 1);

    expect(hexToHsl('#FFFFFF').l).toBeCloseTo(1, 2);
    expect(hexToHsl('#000000').l).toBeCloseTo(0, 2);
  });
});

describe('toneName', () => {
  it('nombra los tonos en español', () => {
    expect(toneName(hexToHsl('#E01B24'))).toBe('rojo');
    expect(toneName(hexToHsl('#FF8C00'))).toBe('naranja');
    expect(toneName(hexToHsl('#FFD700'))).toBe('amarillo');
    expect(toneName(hexToHsl('#22C55E'))).toBe('verde');
    expect(toneName(hexToHsl('#2563EB'))).toBe('azul');
    expect(toneName(hexToHsl('#9D00FF'))).toBe('violeta'); // matiz≈277
    // Neutros por saturación baja.
    expect(toneName(hexToHsl('#0A0A0A'))).toBe('negro');
    expect(toneName(hexToHsl('#9CA3AF'))).toBe('gris');
    expect(toneName(hexToHsl('#F8FAFC'))).toBe('blanco');
  });
});

describe('toneChips', () => {
  it('ofrece un chip por tono del catálogo, ordenado en arcoíris', () => {
    const chips = toneChips();

    const names = chips.map((chip) => chip.name);
    expect(names).toContain('rojo');
    expect(names).toContain('azul');
    expect(names).toContain('verde');
    // Neutros al final.
    expect(names.indexOf('negro')).toBeGreaterThan(names.indexOf('azul'));

    // Orden arcoíris entre cromáticos: los matizies crecen.
    const chromatics = chips.filter((chip) => !chip.neutral);
    const hues = chromatics.map((chip) => chip.hsl.h);
    expect([...hues].sort((a, b) => a - b)).toEqual(hues);
  });

  it('el representativo de cada tono es un color real del catálogo', () => {
    const catalogColors = new Set(
      PALETTES.flatMap((palette) => [
        palette.colors.primary,
        palette.colors.secondary,
        palette.colors.accent,
        palette.colors.background,
        palette.colors.surface,
      ]),
    );
    for (const chip of toneChips()) {
      expect(catalogColors.has(chip.hex), chip.name).toBe(true);
    }
  });
});

describe('palettesByTone', () => {
  it('filtra por tono y ordena de más a menos cercana', () => {
    const chips = toneChips();
    const red = chips.find((chip) => chip.name === 'rojo');
    expect(red).toBeDefined();

    const result = palettesByTone(PALETTES, red!);

    // Distancia circular al matiz del chip (misma fórmula que el filtro).
    const hueGap = (hex: string): number => {
      const h = hexToHsl(hex).h;
      const diff = Math.abs(h - red!.hsl.h) % 360;
      return diff > 180 ? 360 - diff : diff;
    };

    // Toda paleta devulve tiene un color realmente del tono…
    for (const palette of result) {
      const hasTone = [
        palette.colors.primary,
        palette.colors.secondary,
        palette.colors.accent,
      ].some((hex) => hexToHsl(hex).s >= 0.18 && hueGap(hex) <= 22);
      expect(hasTone, palette.name).toBe(true);
    }

    // …y el orden es por cercanía (el primero es el más cercano al tono).
    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThan(PALETTES.length); // hay paletas sin rojo

    const distanceOf = (palette: Palette): number =>
      Math.min(
        ...[palette.colors.primary, palette.colors.secondary, palette.colors.accent].map(hueGap),
      );
    const distances = result.map(distanceOf);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
  });

  it('el chip neutro filtra fondos claros u oscuros según luminosidad', () => {
    const chips = toneChips();
    const white = chips.find((chip) => chip.name === 'blanco');
    const black = chips.find((chip) => chip.name === 'negro');
    expect(white?.neutral).toBe(true);
    expect(black?.neutral).toBe(true);

    const whites = palettesByTone(PALETTES, white!);
    const blacks = palettesByTone(PALETTES, black!);
    for (const palette of whites)
      expect(hexToHsl(palette.colors.background).l).toBeGreaterThan(0.7);
    for (const palette of blacks) expect(hexToHsl(palette.colors.background).l).toBeLessThan(0.3);
    expect(whites.length + blacks.length).toBeGreaterThan(0);
  });
});
