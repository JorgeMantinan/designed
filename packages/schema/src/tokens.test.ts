import { describe, expect, it } from 'vitest';

import { FONT_STACK, LIGHTING_STYLES, VISUAL_STYLES, paletteSchema, themeSchema } from './tokens';

const validPalette = {
  primary: '#6C5CE7',
  secondary: '#00CEC9',
  accent: '#FD79A8',
  background: '#FFFFFF',
  surface: '#F5F5F7',
};

describe('paletteSchema', () => {
  it('exige exactamente los 5 roles de color del producto', () => {
    expect(paletteSchema.safeParse(validPalette).success).toBe(true);
  });

  it('rechaza una paleta incompleta', () => {
    const { accent: _accent, ...incomplete } = validPalette;
    expect(paletteSchema.safeParse(incomplete).success).toBe(false);
  });

  it('rechaza colores que no son hex', () => {
    expect(paletteSchema.safeParse({ ...validPalette, primary: 'purple' }).success).toBe(false);
    expect(paletteSchema.safeParse({ ...validPalette, primary: '#12345' }).success).toBe(false);
  });

  it('permite text y textMuted como opcionales', () => {
    const parsed = paletteSchema.parse(validPalette);
    expect(parsed.text).toBeUndefined();
    expect(paletteSchema.safeParse({ ...validPalette, text: '#111111' }).success).toBe(true);
  });
});

describe('themeSchema', () => {
  it('construye un tema completo solo con la paleta', () => {
    const theme = themeSchema.parse({ palette: validPalette });

    expect(theme.typography.scale).toBe('normal');
    expect(theme.typography.baseFontSizePx).toBe(16);
    expect(theme.spacing.sectionYPx).toBe(64);
    expect(theme.spacing.xs).toBe(4);
    expect(theme.radius.pill).toBe(999);
    expect(theme.shadow.lg).toContain('12px');
    // Colores semánticos de estado con valores por defecto.
    expect(theme.states.success).toBe('#16A34A');
    expect(theme.states.warning).toBe('#D97706');
    expect(theme.states.error).toBe('#DC2626');
    // Preset de estilo visual: apagado por defecto.
    expect(theme.style).toBe('clean');
  });

  it('acepta los presets de estilo visual y rechaza desconocidos', () => {
    for (const style of VISUAL_STYLES) {
      if (style === 'clean') continue;
      const result = themeSchema.safeParse({ palette: validPalette, style });
      expect(result.success, style).toBe(true);
      if (result.success) expect(result.data.style).toBe(style);
    }

    expect(themeSchema.safeParse({ palette: validPalette, style: 'steampunk' }).success).toBe(
      false,
    );
  });

  it('acepta los34 presets de iluminación y rechaza desconocidos', () => {
    expect(LIGHTING_STYLES).toHaveLength(35); //34 luces + none

    for (const lighting of LIGHTING_STYLES) {
      const result = themeSchema.safeParse({ palette: validPalette, lighting });
      expect(result.success, lighting).toBe(true);
      if (result.success) expect(result.data.lighting).toBe(lighting);
    }

    expect(themeSchema.safeParse({ palette: validPalette, lighting: 'stage-light' }).success).toBe(
      false,
    );
    // Apagado por defecto.
    expect(themeSchema.parse({ palette: validPalette }).lighting).toBe('none');
  });

  it('la intensidad de iluminación va de0 a100 con default100', () => {
    expect(themeSchema.parse({ palette: validPalette }).lightingIntensity).toBe(100);
    expect(themeSchema.safeParse({ palette: validPalette, lightingIntensity: 40 }).success).toBe(
      true,
    );
    expect(themeSchema.safeParse({ palette: validPalette, lightingIntensity: 101 }).success).toBe(
      false,
    );
    expect(themeSchema.safeParse({ palette: validPalette, lightingIntensity: -1 }).success).toBe(
      false,
    );
  });

  it('permite sobreescribir tokens parciales', () => {
    const theme = themeSchema.parse({
      palette: validPalette,
      spacing: { sectionYPx: 120 },
      radius: { md: 20 },
    });

    expect(theme.spacing.sectionYPx).toBe(120);
    expect(theme.spacing.md).toBe(16); // default intacto
    expect(theme.radius.md).toBe(20);
    expect(theme.radius.sm).toBe(4); // default intacto
  });

  it('rechaza un tamaño de fuente fuera de rango', () => {
    const result = themeSchema.safeParse({
      palette: validPalette,
      typography: { baseFontSizePx: 100 },
    });
    expect(result.success).toBe(false);
  });

  it('rechaza radios negativos', () => {
    const result = themeSchema.safeParse({
      palette: validPalette,
      radius: { sm: -1 },
    });
    expect(result.success).toBe(false);
  });

  it('rechaza fuentes y sombras con metacaracteres de CSS/SCSS', () => {
    // Vector de inyección: estos strings se emiten tal cual en tokens.scss.
    const injected = 'Arial; } body { background: url(https://evil.example)';
    expect(
      themeSchema.safeParse({ palette: validPalette, typography: { headingFont: injected } })
        .success,
    ).toBe(false);
    expect(
      themeSchema.safeParse({ palette: validPalette, typography: { bodyFont: 'x{y}' } }).success,
    ).toBe(false);
    expect(
      themeSchema.safeParse({ palette: validPalette, shadow: { sm: '1px; } * {' } }).success,
    ).toBe(false);

    // Pilas de fuentes y sombras reales siguen siendo válidas.
    expect(
      themeSchema.safeParse({ palette: validPalette, typography: { headingFont: FONT_STACK } })
        .success,
    ).toBe(true);
    expect(
      themeSchema.safeParse({
        palette: validPalette,
        shadow: { md: '0 4px 12px rgb(0 0 0 / 0.10)' },
      }).success,
    ).toBe(true);
    expect(themeSchema.safeParse({ palette: validPalette, shadow: { lg: 'none' } }).success).toBe(
      true,
    );
  });
});
