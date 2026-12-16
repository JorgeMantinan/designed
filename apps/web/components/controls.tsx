'use client';

import { FONT_STACK } from '@designed/schema';
import { Icon, ICON_NAMES, readableText } from '@designed/components';
import type { ReactNode } from 'react';

import { buildShadow, DEFAULT_SHADOW_PARTS, parseShadow } from '../lib/shadow';
import { useBuilder } from '../lib/store';

import { ColorField, TextField, useLocalValue } from './ui';

import s from './builder.module.scss';

/**
 * Visual, non-technical controls for the properties panel: sliders with live
 * values, preset cards with previews, curated font stacks and quick color
 * swatches. Everything here writes plain values into the design spec — no
 * code knowledge required from the client.
 */

// ── Slider + valor ──────────────────────────────────────────────────────────

export interface SliderNumberFieldProps {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  onChange: (value: number | undefined) => void;
}

/**
 * Range slider with a live readout. Commits on release (pointerup / keyup /
 * blur) so one drag = one undo step.
 */
export function SliderNumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  hint,
  onChange,
}: SliderNumberFieldProps) {
  const [local, setLocal] = useLocalValue(value ?? min);

  const commit = (): void => {
    const next = Number(local);
    const clamped = Math.min(max, Math.max(min, Number.isNaN(next) ? min : next));
    if (clamped === (value ?? min)) return;
    onChange(clamped);
  };

  return (
    <label className={s.field}>
      <span className={s.fieldLabelRow}>
        <span className={s.fieldLabel}>{label}</span>
        <output className={s.sliderValue}>
          {local}
          {unit}
        </output>
      </span>
      <input
        className={s.slider}
        type="range"
        min={min}
        max={max}
        step={step}
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      {hint && <small className={s.fieldHint}>{hint}</small>}
    </label>
  );
}

// ── Fila de presets con preview ─────────────────────────────────────────────

export interface PresetOption {
  id: string;
  label: string;
}

export function PresetRow({
  options,
  value,
  onSelect,
  renderPreview,
  label,
}: {
  options: PresetOption[];
  value: string | null;
  onSelect: (id: string) => void;
  renderPreview?: (id: string) => ReactNode;
  label?: string;
}) {
  return (
    <div className={s.field}>
      {label && <span className={s.fieldLabel}>{label}</span>}
      <div className={s.presetRow} role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            className={value === option.id ? s.presetActive : s.preset}
            onClick={() => onSelect(option.id)}
            title={option.label}
          >
            {renderPreview?.(option.id)}
            <span className={s.presetLabel}>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Combinaciones de color para botones ─────────────────────────────────────

/**
 * Fila de combinaciones bg/fg de UN botón con la paleta actual: cada chip es
 * una muestra real (fondo de la paleta + texto legible con la MISMA regla que
 * el `Button` renderizado, vía `readableText`). El chip "Paleta" quita el
 * color propio y deja que el botón siga los colores del tema.
 */
export function ButtonColorRow({
  value,
  onPick,
  label = 'Combinaciones con tu paleta',
}: {
  /** Color propio del botón; `undefined` = sigue la paleta. */
  value: string | undefined;
  onPick: (color: string | undefined) => void;
  label?: string;
}) {
  const { state } = useBuilder();
  const palette = state.spec.theme.palette;

  const combos: { id: string; text: string; color: string | undefined }[] = [
    { id: 'palette', text: 'Paleta', color: undefined },
    { id: 'primary', text: 'Primaria', color: palette.primary },
    { id: 'secondary', text: 'Secundaria', color: palette.secondary },
    { id: 'accent', text: 'Acento', color: palette.accent },
    { id: 'surface', text: 'Superficie', color: palette.surface },
    { id: 'text', text: 'Texto', color: palette.text ?? '#111827' },
    { id: 'white', text: 'Blanco', color: '#FFFFFF' },
    { id: 'black', text: 'Negro', color: '#000000' },
  ];
  const isActive = (color: string | undefined): boolean =>
    color === undefined ? value == null : value === color;

  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <div className={s.presetRow} role="radiogroup" aria-label={label}>
        {combos.map((combo) => {
          // "Paleta" muestra el primario como representante del estilo auto.
          const background = combo.color ?? palette.primary;
          return (
            <button
              key={combo.id}
              type="button"
              role="radio"
              aria-checked={isActive(combo.color)}
              className={isActive(combo.color) ? s.presetActive : s.preset}
              style={{ background, color: readableText(background) }}
              title={combo.color ? `Usar ${combo.color}` : 'Seguir la paleta (sin color propio)'}
              onClick={() => onPick(combo.color)}
            >
              <span className={s.presetLabel}>{combo.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Preset de sombras (aplica el trío sm/md/lg de golpe) ───────────────────

export interface ShadowPreset extends PresetOption {
  sm: string;
  md: string;
  lg: string;
}

export const SHADOW_PRESETS: readonly ShadowPreset[] = [
  { id: 'none', label: 'Sin sombra', sm: 'none', md: 'none', lg: 'none' },
  {
    id: 'sutil',
    label: 'Sutil',
    sm: '0 1px 2px rgb(0 0 0 / 0.10)',
    md: '0 2px 6px rgb(0 0 0 / 0.12)',
    lg: '0 6px 16px rgb(0 0 0 / 0.14)',
  },
  {
    id: 'equilibrada',
    label: 'Equilibrada',
    sm: '0 2px 4px rgb(0 0 0 / 0.12)',
    md: '0 8px 20px rgb(0 0 0 / 0.18)',
    lg: '0 20px 48px rgb(0 0 0 / 0.22)',
  },
  {
    id: 'profunda',
    label: 'Profunda',
    sm: '0 4px 8px rgb(0 0 0 / 0.16)',
    md: '0 14px 32px rgb(0 0 0 / 0.26)',
    lg: '0 32px 72px rgb(0 0 0 / 0.34)',
  },
];

export function currentShadowPresetId(
  shadow: { sm: string; md: string; lg: string } | undefined,
): string | null {
  if (!shadow) return null;
  return (
    SHADOW_PRESETS.find(
      (preset) => preset.sm === shadow.sm && preset.md === shadow.md && preset.lg === shadow.lg,
    )?.id ?? null
  );
}

/**
 * Visual shadow editor: sliders for offset/blur/spread/opacity + a color
 * picker with live preview. Writes a plain CSS string back (the spec stores
 * shadows as CSS), so no code knowledge is needed from the client.
 */
export function ShadowEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (css: string) => void;
}) {
  const current = parseShadow(value) ?? DEFAULT_SHADOW_PARTS;

  const patch = (changes: Partial<typeof current>): void => {
    onChange(buildShadow({ ...current, ...changes }));
  };

  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>Vista previa</span>
      <div className={s.shadowPreview} style={{ boxShadow: buildShadow(current) }} />
      <div className={s.twoCols}>
        <SliderNumberField
          label="Distancia lateral"
          value={current.x}
          min={-20}
          max={20}
          unit=" px"
          onChange={(v) => patch({ x: Number(v ?? 0) })}
        />
        <SliderNumberField
          label="Distancia hacia abajo"
          value={current.y}
          min={-20}
          max={40}
          unit=" px"
          onChange={(v) => patch({ y: Number(v ?? 0) })}
        />
      </div>
      <div className={s.twoCols}>
        <SliderNumberField
          label="Difuminado"
          value={current.blur}
          min={0}
          max={80}
          unit=" px"
          onChange={(v) => patch({ blur: Number(v ?? 0) })}
        />
        <SliderNumberField
          label="Grosor"
          value={current.spread}
          min={-10}
          max={40}
          unit=" px"
          onChange={(v) => patch({ spread: Number(v ?? 0) })}
        />
      </div>
      <SliderNumberField
        label="Opacidad"
        value={Math.round(current.opacity * 100)}
        min={0}
        max={100}
        unit=" %"
        onChange={(v) => patch({ opacity: Math.round(Number(v ?? 10)) / 100 })}
      />
      <ColorField
        label="Color de la sombra"
        value={current.color}
        onCommit={(v) => typeof v === 'string' && patch({ color: v })}
      />
      <button
        type="button"
        className={s.ghostButton}
        onClick={() => onChange('none')}
        title="Quita la sombra por completo"
      >
        Sin sombra
      </button>
    </div>
  );
}

// ── Preset de densidad (aplica la escala de espaciado completa) ─────────────

export interface DensityPreset extends PresetOption {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
  sectionYPx: number;
  sectionXPx: number;
}

export const DENSITY_PRESETS: readonly DensityPreset[] = [
  {
    id: 'compacta',
    label: 'Compacta',
    xs: 2,
    sm: 4,
    md: 8,
    lg: 12,
    xl: 20,
    xxl: 32,
    sectionYPx: 40,
    sectionXPx: 16,
  },
  {
    id: 'normal',
    label: 'Normal',
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 40,
    xxl: 64,
    sectionYPx: 64,
    sectionXPx: 16,
  },
  {
    id: 'amplia',
    label: 'Amplia',
    xs: 6,
    sm: 10,
    md: 20,
    lg: 30,
    xl: 48,
    xxl: 80,
    sectionYPx: 88,
    sectionXPx: 24,
  },
  {
    id: 'generosa',
    label: 'Generosa',
    xs: 8,
    sm: 14,
    md: 24,
    lg: 36,
    xl: 56,
    xxl: 96,
    sectionYPx: 112,
    sectionXPx: 32,
  },
];

export function currentDensityPresetId(spacing: {
  xs: number;
  md: number;
  lg: number;
  sectionYPx: number;
}): string | null {
  return (
    DENSITY_PRESETS.find(
      (preset) =>
        preset.xs === spacing.xs &&
        preset.md === spacing.md &&
        preset.lg === spacing.lg &&
        preset.sectionYPx === spacing.sectionYPx,
    )?.id ?? null
  );
}

// ── Preset de esquinas ──────────────────────────────────────────────────────

export interface RadiusPreset extends PresetOption {
  sm: number;
  md: number;
  lg: number;
}

export const RADIUS_PRESETS: readonly RadiusPreset[] = [
  { id: 'recto', label: 'Recto', sm: 0, md: 0, lg: 0 },
  { id: 'sutil', label: 'Sutil', sm: 4, md: 8, lg: 12 },
  { id: 'suave', label: 'Suave', sm: 6, md: 12, lg: 20 },
  { id: 'redondeado', label: 'Redondeado', sm: 10, md: 20, lg: 32 },
  { id: 'muy-redondeado', label: 'Muy redondeado', sm: 16, md: 28, lg: 44 },
];

export function currentRadiusPresetId(radius: {
  sm: number;
  md: number;
  lg: number;
}): string | null {
  return (
    RADIUS_PRESETS.find(
      (preset) => preset.sm === radius.sm && preset.md === radius.md && preset.lg === radius.lg,
    )?.id ?? null
  );
}

// ── Tipografías curadas ─────────────────────────────────────────────────────

export interface FontOption extends PresetOption {
  value: string;
}

export const FONT_OPTIONS: readonly FontOption[] = [
  {
    id: 'sistema',
    label: 'Sistema (moderna)',
    // idéntico al FONT_STACK por defecto del schema para que el selector
    // reconozca la fuente inicial en vez de mostrar la pila cruda.
    value: FONT_STACK,
  },
  { id: 'clasica', label: 'Clásica (Arial)', value: 'Arial, Helvetica, sans-serif' },
  { id: 'elegante', label: 'Elegante (Georgia)', value: "Georgia, 'Times New Roman', serif" },
  { id: 'editorial', label: 'Editorial (Palatino)', value: "'Palatino Linotype', Palatino, serif" },
  { id: 'redondeada', label: 'Redondeada (Trebuchet)', value: "'Trebuchet MS', sans-serif" },
  { id: 'tecnica', label: 'Técnica (Consolas)', value: "Consolas, 'Courier New', monospace" },
  { id: 'personalizada', label: 'Personalizada…', value: '' },
];

const normalizeStack = (stack: string): string => stack.trim().replace(/\s+/g, ' ');

export function currentFontId(font: string): string {
  const wanted = normalizeStack(font);
  return FONT_OPTIONS.find((option) => option.value === wanted)?.id ?? 'personalizada';
}

/** First family of a stack ("Georgia, serif" → "Georgia") for the simple input. */
function firstFamily(stack: string): string {
  return (
    normalizeStack(stack)
      .split(',')[0]
      ?.replace(/^['"]|['"]$/g, '') ?? ''
  );
}

export const WEIGHT_OPTIONS: readonly PresetOption[] = [
  { id: '300', label: 'Ligera (300)' },
  { id: '400', label: 'Normal (400)' },
  { id: '500', label: 'Media (500)' },
  { id: '600', label: 'Seminegrita (600)' },
  { id: '700', label: 'Negrita (700)' },
  { id: '800', label: 'Extra (800)' },
];

// ── Colores rápidos de la paleta actual ─────────────────────────────────────

/** Curated font picker: preset stacks plus an escape hatch for custom CSS. */
export function FontField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const selectedId = currentFontId(value);

  return (
    <>
      <label className={s.field}>
        <span className={s.fieldLabel}>{label}</span>
        <select
          className={s.select}
          value={selectedId}
          onChange={(event) => {
            const id = event.target.value;
            // "Personalizada" escribe la primera familia actual para abrir el
            // editor simple (antes no hacía nada: '' es falsy y se ignoraba).
            if (id === 'personalizada') {
              onChange(firstFamily(value) || 'Georgia');
              return;
            }
            const option = FONT_OPTIONS.find((item) => item.id === id);
            if (option?.value) onChange(option.value);
          }}
        >
          {FONT_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {selectedId === 'personalizada' && (
        <TextField
          label="Nombre de la fuente"
          value={firstFamily(value)}
          placeholder="Georgia"
          hint="Escribe solo la letra, por ejemplo «Georgia» o «Comic Sans MS». Las pilas largas no hacen falta."
          onCommit={(next) => typeof next === 'string' && onChange(next.trim())}
        />
      )}
    </>
  );
}

/** Quick-pick row: the current palette colors as one-click options. */
export function PaletteSwatches({
  colors,
  onPick,
  label,
}: {
  colors: string[];
  onPick: (value: string) => void;
  label?: string;
}) {
  return (
    <div className={s.field}>
      {label && <span className={s.fieldLabel}>{label}</span>}
      <div className={s.swatchRow}>
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            className={s.swatchButton}
            style={{ background: color }}
            onClick={() => onPick(color)}
            title={color}
            aria-label={`Usar el color ${color}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Visual icon picker: a grid of every built-in icon (no code names needed). */
export function IconField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <div className={s.iconGrid} role="radiogroup" aria-label={label}>
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          className={!value ? s.iconChipActive : s.iconChip}
          onClick={() => onChange(undefined)}
        >
          ninguno
        </button>
        {ICON_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={value === name}
            className={value === name ? s.iconChipActive : s.iconChip}
            title={name}
            onClick={() => onChange(name)}
          >
            <Icon name={name} size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}
