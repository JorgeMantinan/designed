import { z } from 'zod';

import { hexColorSchema, pxSchema } from './common';

/**
 * Design tokens: centralized design variables (colors, typography, spacing,
 * radii, shadows).
 *
 * NOTE: "tokens" here does NOT mean AI. These are design variables in the
 * Material/Shopify/Figma sense, compiled to SCSS + CSS custom properties so a
 * single token change restyles the whole exported website.
 */

/**
 * Palette of 5 colors — the product decision: every palette has exactly these
 * roles. Text colors are optional overrides; when absent, the palette package
 * derives them from `background` with WCAG-aware contrast.
 */
export const paletteSchema = z.object({
  /** Buttons, links, accents. */
  primary: hexColorSchema,
  /** Secondary supports, badges. */
  secondary: hexColorSchema,
  /** Vivid accent: highlights, hover states. */
  accent: hexColorSchema,
  /** Page background. */
  background: hexColorSchema,
  /** Cards, panels, alternate sections. */
  surface: hexColorSchema,
  /** Body text override. Derived from `background` when omitted. */
  text: hexColorSchema.optional(),
  /** Muted text override. Derived from `background` when omitted. */
  textMuted: hexColorSchema.optional(),
});

/** Default font stack for headings and body — kept in sync with the builder's FONT_OPTIONS. */
export const FONT_STACK =
  "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Charset allowlist for font stacks and shadows: they are emitted verbatim
 * into the generated SCSS (`$font_heading: <valor>;`), so CSS/SCSS
 * metacharacters (`;{}<>`) would allow a crafted design JSON to inject rules
 * into the exported stylesheet. Everything real font/shadow syntax needs is
 * allowed (letters, digits, quotes, commas, parens, `#`, `/`, `.`).
 */
const FONT_STACK_PATTERN = /^[A-Za-z0-9\s,'"%#()+\-.[\]_]+$/;
const SHADOW_PATTERN = /^[A-Za-z0-9\s,#%()+\-./]+$/;

export const typographySchema = z.object({
  headingFont: z
    .string()
    .min(1)
    .max(300)
    .regex(FONT_STACK_PATTERN, 'pila de fuentes no válida (sin ;{}<>)')
    .default(FONT_STACK),
  bodyFont: z
    .string()
    .min(1)
    .max(300)
    .regex(FONT_STACK_PATTERN, 'pila de fuentes no válida (sin ;{}<>)')
    .default(FONT_STACK),
  baseFontSizePx: z.number().int().min(12).max(32).default(16),
  headingWeight: z.number().int().min(100).max(900).default(700),
  bodyWeight: z.number().int().min(100).max(900).default(400),
  scale: z.enum(['compact', 'normal', 'large']).default('normal'),
});

export const spacingSchema = z.object({
  xs: pxSchema.default(4),
  sm: pxSchema.default(8),
  md: pxSchema.default(16),
  lg: pxSchema.default(24),
  xl: pxSchema.default(40),
  xxl: pxSchema.default(64),
  /** Default vertical padding of sections. */
  sectionYPx: pxSchema.default(64),
  /** Default horizontal padding of sections. */
  sectionXPx: pxSchema.default(16),
});

export const radiusSchema = z.object({
  sm: pxSchema.default(4),
  md: pxSchema.default(8),
  lg: pxSchema.default(16),
  /** Rounded pill (999px reads as a full radius for any box size). */
  pill: pxSchema.default(999),
});

export const shadowSchema = z.object({
  sm: z
    .string()
    .min(1)
    .max(200)
    .regex(SHADOW_PATTERN, 'sombra no válida (sin ;{}<>)')
    .default('0 1px 2px rgb(0 0 0 / 0.08)'),
  md: z
    .string()
    .min(1)
    .max(200)
    .regex(SHADOW_PATTERN, 'sombra no válida (sin ;{}<>)')
    .default('0 4px 12px rgb(0 0 0 / 0.10)'),
  lg: z
    .string()
    .min(1)
    .max(200)
    .regex(SHADOW_PATTERN, 'sombra no válida (sin ;{}<>)')
    .default('0 12px 32px rgb(0 0 0 / 0.14)'),
});

/**
 * Semantic state colors: success / warning / error. Emitted as
 * `--color-success|warning|error` and used by forms, alerts, countdown
 * expiry and badges so every design ships a consistent feedback palette.
 */
export const statesSchema = z.object({
  success: hexColorSchema.default('#16A34A'),
  warning: hexColorSchema.default('#D97706'),
  error: hexColorSchema.default('#DC2626'),
});

export const DEFAULT_TYPOGRAPHY = {
  headingFont: FONT_STACK,
  bodyFont: FONT_STACK,
  baseFontSizePx: 16,
  headingWeight: 700,
  bodyWeight: 400,
  scale: 'normal',
} as const satisfies z.input<typeof typographySchema>;

export const DEFAULT_SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 40,
  xxl: 64,
  sectionYPx: 64,
  sectionXPx: 16,
} as const satisfies z.input<typeof spacingSchema>;

export const DEFAULT_RADIUS = {
  sm: 4,
  md: 8,
  lg: 16,
  pill: 999,
} as const satisfies z.input<typeof radiusSchema>;

export const DEFAULT_SHADOW = {
  sm: '0 1px 2px rgb(0 0 0 / 0.08)',
  md: '0 4px 12px rgb(0 0 0 / 0.10)',
  lg: '0 12px 32px rgb(0 0 0 / 0.14)',
} as const satisfies z.input<typeof shadowSchema>;

export const DEFAULT_STATES = {
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
} as const satisfies z.input<typeof statesSchema>;

/**
 * Visual style presets layered on top of the palette: they change the finish
 * (casing, radii, shadows, photo treatment, type feel) but never the colors —
 * the palette stays the user's. Thirty-nine looks, from clean to anime.
 */
export const VISUAL_STYLES = [
  'clean',
  'vintage',
  'cyberpunk',
  'brutalist',
  'y2k',
  'vaporwave',
  'synthwave',
  'artdeco',
  'swiss',
  'memphis',
  'riso',
  'glitch',
  'gothic',
  'glass',
  'aero',
  'webcore',
  // ── Diseño gráfico (tanda nueva) ──────────────────────────────────────────
  'minimalism',
  'maximalism',
  'futuristic',
  'vector-art',
  'collage-art',
  'pop-art',
  'clay',
  'pixel-art',
  'editorial',
  'surreal',
  'bohemian',
  'victorian',
  'graffiti',
  'aurora',
  'handwritten',
  // ── Estilos ilustrados (tanda de prompts de arte) ─────────────────────────
  'neon-punk',
  'ligne-claire',
  'graphic-noir',
  'superflat',
  'cartoon-modern',
  'constructivism',
  'caricature',
  'anime',
] as const;

/**
 * Photographic lighting presets (34 + none): each paints a light over the
 * whole design — direction, tint and contrast of a real photo set.
 */
export const LIGHTING_STYLES = [
  'none',
  'high-key',
  'low-key',
  'rembrandt',
  'butterfly',
  'split-light',
  'loop-light',
  'broad-light',
  'short-light',
  'chiaroscuro',
  'silhouette',
  'rim-light',
  'hard-light',
  'soft-light',
  'bounce-light',
  'top-light',
  'underlight',
  'golden-hour',
  'blue-hour',
  'day-for-night',
  'moonlight',
  'window-light',
  'practical-light',
  'firelight',
  'venetian-blinds',
  'dappled-light',
  'volumetric-light',
  'flat-light',
  'neon-light',
  'teal-orange',
  'monochrome-red',
  'screen-glow',
  'passing-light',
  'strobe-light',
  'theatrical-light',
] as const;

/** Tipado de un preset de iluminación (para props de componentes). */
export type LightingStyle = (typeof LIGHTING_STYLES)[number];

/** Global theme of a design. Only `palette` is mandatory. */
export const themeSchema = z.object({
  palette: paletteSchema,
  /** Visual preset applied over the palette (see VISUAL_STYLES). */
  style: z.enum(VISUAL_STYLES).default('clean'),
  /** Photographic lighting preset painted over the whole design. */
  lighting: z.enum(LIGHTING_STYLES).default('none'),
  /** Lighting layer strength in percent (0-100;100 = tal cual el preset). */
  lightingIntensity: z.number().min(0).max(100).default(100),
  typography: typographySchema.default({ ...DEFAULT_TYPOGRAPHY }),
  spacing: spacingSchema.default({ ...DEFAULT_SPACING }),
  radius: radiusSchema.default({ ...DEFAULT_RADIUS }),
  shadow: shadowSchema.default({ ...DEFAULT_SHADOW }),
  states: statesSchema.default({ ...DEFAULT_STATES }),
});

export type PaletteSpec = z.infer<typeof paletteSchema>;
export type TypographySpec = z.infer<typeof typographySchema>;
export type SpacingSpec = z.infer<typeof spacingSchema>;
export type RadiusSpec = z.infer<typeof radiusSchema>;
export type ShadowSpec = z.infer<typeof shadowSchema>;
export type StatesSpec = z.infer<typeof statesSchema>;
export type ThemeSpec = z.infer<typeof themeSchema>;
