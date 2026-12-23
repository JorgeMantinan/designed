'use client';

import { BACKGROUND_EFFECTS } from '@designed/animations';
import { Button } from '@designed/components';
import { LIGHTING_STYLES, SECTION_KINDS, VISUAL_STYLES } from '@designed/schema';
import type { DesignSpec, ImageOverlayInput, NavItem } from '@designed/schema';
import { toCssVariables } from '@designed/tokens';
import { useMemo, useState } from 'react';

import {
  createDefaultComponent,
  FOOTER_COLUMN_LIST,
  FOOTER_FIELDS,
  HEADER_MENU_FIELDS,
  newId,
  reassignIds,
} from '../lib/fields';
import { BUTTON_VARIANT_OPTIONS } from '../lib/fields';
import { mergeDeep, normalizeAnimation, normalizeHover } from '../lib/normalize';
import { normalizePagePath, sectionsOwner, uniquePagePath } from '../lib/pages';
import { useBuilder } from '../lib/store';

import { AnimationPicker } from './AnimationPicker';
import {
  ButtonColorRow,
  currentDensityPresetId,
  currentRadiusPresetId,
  currentShadowPresetId,
  DENSITY_PRESETS,
  FontField,
  IconField,
  PaletteSwatches,
  PresetRow,
  RADIUS_PRESETS,
  SHADOW_PRESETS,
  ShadowEditor,
  SliderNumberField,
  WEIGHT_OPTIONS,
} from './controls';
import { FieldsEditor, FieldsForm, ListEditor } from './FieldsEditor';
import { PalettePanel } from './PalettePanel';
import { TranslationsPanel } from './TranslationsPanel';
import { UploadButton } from './UploadButton';
import s from './builder.module.scss';
import {
  ButtonRow,
  CheckboxField,
  ColorField,
  DangerButton,
  PanelSection,
  SelectField,
  TextField,
} from './ui';

type SectionDraft = DesignSpec['sections'][number];
type RowDraft = SectionDraft['rows'][number];
type ColumnDraft = RowDraft['columns'][number];

const SECTION_KIND_LABELS: Record<string, string> = {
  hero: 'Hero',
  features: 'Funciones',
  pricing: 'Precios',
  testimonials: 'Testimonios',
  faq: 'FAQ',
  cta: 'Llamada a la acción',
  logos: 'Logos',
  stats: 'Cifras',
  carousel: 'Carrusel',
  gallery: 'Galería',
  team: 'Equipo',
  blog: 'Blog',
  contact: 'Contacto',
  generic: 'Genérica',
};

const COMPONENT_TYPE_LABELS: Record<string, string> = {
  heading: 'Título',
  text: 'Texto',
  buttonGroup: 'Botones',
  badge: 'Etiqueta',
  image: 'Imagen',
  featureCard: 'Tarjeta de función',
  pricingCard: 'Tarjeta de precio',
  testimonialCard: 'Testimonio',
  stat: 'Cifra',
  featureList: 'Lista de funciones',
  faqList: 'Preguntas frecuentes',
  logoCloud: 'Nube de logos',
  carousel: 'Carrusel',
  divider: 'Separador',
  spacer: 'Espaciador',
  contactForm: 'Formulario de contacto',
  countdown: 'Cuenta atrás',
  progressBar: 'Barra de progreso',
  callout: 'Aviso destacado',
  rating: 'Valoración',
  figure: 'Imagen con pie',
  productCard: 'Tarjeta de producto',
  teamMemberCard: 'Miembro del equipo',
  blogPostCard: 'Tarjeta de artículo',
  marquee: 'Marquesina',
  avatar: 'Avatar',
  imageCard: 'Tarjeta con imagen',
  steps: 'Pasos',
  video: 'Vídeo',
  masonry: 'Galería masonry',
  flipCard: 'Tarjeta que gira',
  tabs: 'Pestañas',
  hoverRevealCard: 'Tarjeta con revelado',
  breadcrumbs: 'Miga de pan',
  cardCarousel: 'Carrusel de tarjetas',
  searchBar: 'Buscador',
  comparisonTable: 'Comparativa de planes',
  tiltCard: 'Tarjeta inclinada',
  kicker: 'Antetítulo',
  collage: 'Collage con parallax',
  frameSequence: 'Película con scroll',
  spiralGallery: 'Galería en espiral',
  mediaRibbon: 'Cinta de medios',
  particlePortrait: 'Retrato de partículas',
  hoverPreview: 'Vista previa al pasar',
};

const ANIMATABLE_TYPES = new Set(
  Object.keys(COMPONENT_TYPE_LABELS).filter(
    (type) => !['badge', 'divider', 'spacer', 'marquee'].includes(type),
  ),
);

/** Etiquetas de los presets de estilo visual (capa de acabado sobre la paleta). */
const STYLE_LABELS: Record<string, string> = {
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

const LIGHTING_LABELS: Record<string, string> = {
  none: 'Sin iluminación',
  'high-key': 'Luz alta — todo brillante, sombras mínimas',
  'low-key': 'Luz baja — foco central, bordes oscuros',
  rembrandt: 'Rembrandt — luz a45° con triángulo en la mejilla',
  butterfly: 'Mariposa — foco frontal alto, centrado',
  'split-light': 'Luz partida — media iluminada, media en sombra',
  'loop-light': 'Bucle — lateral suave desde un lado',
  'broad-light': 'Luz ancha — frontal, pareja y brillante',
  'short-light': 'Luz corta — la cara queda en sombra',
  chiaroscuro: 'Claroscuro — luz y sombra extremas',
  silhouette: 'Silueta — contraluz sobre fondo brillante',
  'rim-light': 'Luz de contorno — halo en los bordes',
  'hard-light': 'Luz dura — sombras nítidas y marcadas',
  'soft-light': 'Luz suave — degradado parejo y delicado',
  'bounce-light': 'Luz de rebote — relleno reflejado desde abajo',
  'top-light': 'Luz cenital — desde arriba',
  underlight: 'Luz cenital inversa — desde abajo (terror)',
  'golden-hour': 'Hora dorada — ámbar cálido de atardecer',
  'blue-hour': 'Hora azul — crepúsculo frío',
  'day-for-night': 'Día por noche — día virado a noche',
  moonlight: 'Luna — azul pálido con foco frío',
  'window-light': 'Luz de ventana — haz lateral de una ventana',
  'practical-light': 'Luz práctica — fuente cálida en escena',
  firelight: 'Luz de fuego — brillo anaranjado desde abajo',
  'venetian-blinds': 'Persianas — bandas de sombra paralelas',
  'dappled-light': 'Luz moteada — manchas de dosel de árboles',
  'volumetric-light': 'Luz volumétrica — rayos de polvo en el aire',
  'flat-light': 'Luz plana — sin sombras, todo parejo',
  'neon-light': 'Neón — halo magenta y cian sobre base oscura',
  'teal-orange': 'Teal & orange — duotono de cine',
  'monochrome-red': 'Rojo monocromo — gel rojo sobre todo',
  'screen-glow': 'Resplandor de pantalla — monitor en la oscuridad',
  'passing-light': 'Rayo que cruza — haz que atraviesa la escena',
  'strobe-light': 'Estroboscópica — bandas duras de contraste',
  'theatrical-light': 'Teatral — geles de color en esquinas opuestas',
};

/** Right panel: contextual editor for the current selection. */
export function PropertiesPanel() {
  const { state } = useBuilder();

  switch (state.selection.kind) {
    case 'global':
      return <GlobalPanel />;
    case 'page':
      return <PageForm pageId={state.selection.id} />;
    case 'header':
      return <HeaderForm />;
    case 'footer':
      return <FooterForm />;
    case 'section':
      return <SectionForm sectionId={state.selection.id} />;
    case 'row':
      return <RowForm sectionId={state.selection.sectionId} rowId={state.selection.id} />;
    case 'column':
      return <ColumnForm sectionId={state.selection.sectionId} columnId={state.selection.id} />;
    case 'component':
      return (
        <ComponentForm sectionId={state.selection.sectionId} componentId={state.selection.id} />
      );
    default:
      return null;
  }
}

function useUpdate(label = 'Cambio'): (mutate: (draft: DesignSpec) => void) => void {
  const { dispatch } = useBuilder();
  // El `label` alimenta el panel de Historial (qué se cambió en cada paso).
  return (mutate) => dispatch({ type: 'update', mutate, label });
}

function findSection(draft: DesignSpec, id: string): SectionDraft | undefined {
  // Ids are globally unique: search home first, then every extra page.
  const root = draft.sections.find((section) => section.id === id);
  if (root) return root;
  for (const page of draft.pages) {
    const found = page.sections.find((section) => section.id === id);
    if (found) return found;
  }
  return undefined;
}

/** Advances an item inside an array (reorder helper). */
function moveItem<T>(items: T[], index: number, delta: number): void {
  const target = index + delta;
  if (index < 0 || target < 0 || target >= items.length) return;
  const [moved] = items.splice(index, 1);
  if (moved) items.splice(target, 0, moved);
}

// ── Global: diseño visual + paletas ─────────────────────────────────────────

function GlobalPanel() {
  const [tab, setTab] = useState<'diseno' | 'paletas' | 'historial' | 'css' | 'traducir'>('diseno');

  return (
    <>
      <div className={s.tabRow}>
        <button
          type="button"
          className={tab === 'diseno' ? s.tabActive : s.tab}
          onClick={() => setTab('diseno')}
        >
          Diseño
        </button>
        <button
          type="button"
          className={tab === 'paletas' ? s.tabActive : s.tab}
          onClick={() => setTab('paletas')}
        >
          Paletas
        </button>
        <button
          type="button"
          className={tab === 'historial' ? s.tabActive : s.tab}
          onClick={() => setTab('historial')}
        >
          Historial
        </button>
        <button
          type="button"
          className={tab === 'css' ? s.tabActive : s.tab}
          onClick={() => setTab('css')}
        >
          CSS
        </button>
        <button
          type="button"
          className={tab === 'traducir' ? s.tabActive : s.tab}
          onClick={() => setTab('traducir')}
        >
          Traducir
        </button>
      </div>

      {tab === 'diseno' && <DesignSettingsPanel />}
      {tab === 'paletas' && <PalettePanel />}
      {tab === 'historial' && <HistoryPanel />}
      {tab === 'css' && <CssPanel />}
      {tab === 'traducir' && <TranslationsPanel />}
    </>
  );
}

/**
 * Historial visual: cada paso del deshacer con la etiqueta de lo que cambió
 * (fecha/hora incluida) y salto directo a cualquier estado con un clic.
 */
function HistoryPanel() {
  const { state, dispatch } = useBuilder();
  // Línea temporal completa: pasos ya hechos + estado actual + rama futura
  // (así los pasos "deshechos" siguen visibles y se puede re-saltar a ellos).
  const timeline = [
    ...state.past,
    { source: state.source, label: state.label, at: state.labelAt },
    ...state.future,
  ];
  const current = state.past.length;

  return (
    <div className={s.history}>
      <div className={s.historyActions}>
        <button
          type="button"
          className={s.tab}
          disabled={current === 0}
          onClick={() => dispatch({ type: 'undo' })}
        >
          ↩ Deshacer
        </button>
        <button
          type="button"
          className={s.tab}
          disabled={current >= timeline.length - 1}
          onClick={() => dispatch({ type: 'redo' })}
        >
          ↪ Rehacer
        </button>
      </div>

      <ol className={s.historyList}>
        {timeline
          .map((entry, index) => ({ ...entry, index }))
          .reverse()
          .map((entry) => (
            <li key={entry.index}>
              <button
                type="button"
                className={
                  entry.index === current
                    ? s.historyCurrent
                    : entry.index > current
                      ? s.historyFuture
                      : s.historyItem
                }
                onClick={() => dispatch({ type: 'jump', index: entry.index })}
              >
                <span className={s.historyLabel}>
                  {entry.index === current ? '● ' : ''}
                  {entry.label}
                </span>
                <time className={s.historyTime} dateTime={new Date(entry.at).toISOString()}>
                  {new Date(entry.at).toLocaleTimeString('es-ES')}
                </time>
              </button>
            </li>
          ))}
      </ol>

      <p className={s.hint}>
        Cada cambio guarda una instantánea (hasta60 pasos). Haz clic en un paso para volver a él; el
        punto ● marca el estado actual.
      </p>
    </div>
  );
}

/**
 * Visor del CSS generado: bloque `:root` con las variables del tema actual,
 * idéntico al que emite el export (`src/styles/tokens.scss`) y al que usa la
 * preview en vivo. Copiable y descargable para pegarlo donde haga falta.
 */
function CssPanel() {
  const { state } = useBuilder();
  const css = useMemo(() => toCssVariables(state.spec.theme), [state.spec.theme]);
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(css);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
    window.setTimeout(() => setStatus('idle'), 1600);
  };

  const download = (): void => {
    const url = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'tokens.css';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={s.cssPanel}>
      <div className={s.historyActions}>
        <button type="button" className={s.tab} onClick={() => void copy()}>
          {status === 'copied' ? '✓ Copiado' : status === 'error' ? 'Copia manual' : 'Copiar CSS'}
        </button>
        <button type="button" className={s.tab} onClick={download}>
          ⬇ Descargar tokens.css
        </button>
      </div>

      <pre className={s.cssCode}>{css}</pre>

      <p className={s.hint}>
        Variables CSS del tema actual: es exactamente lo que se emite en el export (
        <code>src/styles/tokens.scss</code>) y lo que aplica la preview en vivo.
      </p>
    </div>
  );
}

function DesignSettingsPanel() {
  const { state } = useBuilder();
  const update = useUpdate('Ajustes del diseño');
  const [shadowLevel, setShadowLevel] = useState<'sm' | 'md' | 'lg'>('md');
  const theme = state.spec.theme;
  const typo = theme.typography;
  const spacing = theme.spacing;
  const radius = theme.radius;
  const shadow = theme.shadow;

  const number =
    (key: 'baseFontSizePx' | 'headingWeight' | 'bodyWeight', fallback: number) =>
    (value: string | number | undefined) =>
      update((draft) => void (draft.theme.typography[key] = Number(value ?? fallback)));

  const spacingField = (key: keyof typeof spacing, fallback: number, label: string, max = 120) => (
    <SliderNumberField
      label={label}
      value={spacing[key]}
      min={0}
      max={max}
      unit=" px"
      onChange={(value) =>
        update((draft) => void (draft.theme.spacing[key] = Number(value ?? fallback)))
      }
    />
  );

  const radiusField = (key: 'sm' | 'md' | 'lg', label: string) => (
    <SliderNumberField
      label={label}
      value={radius[key]}
      min={0}
      max={60}
      unit=" px"
      onChange={(value) => update((draft) => void (draft.theme.radius[key] = Number(value ?? 8)))}
    />
  );

  return (
    <>
      <PanelSection title="Idioma del sitio">
        <SelectField
          label="Idioma del sitio"
          value={state.spec.meta.lang ?? 'es'}
          options={[
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'English' },
          ]}
          onChange={(value) => update((draft) => void (draft.meta.lang = value as 'es' | 'en'))}
        />
        <p className={s.hint}>
          Cambia a <strong>English</strong> para traducir: los campos de texto que edites se guardan
          como traducción (el contenido original en español queda intacto) y la vista, el{' '}
          <code>&lt;html lang&gt;</code> y el export pasan a ese idioma. La estructura, colores e
          imágenes son comunes a todos los idiomas.
        </p>
      </PanelSection>

      <PanelSection title="Estados (feedback)">
        <ColorField
          label="Éxito"
          value={theme.states.success}
          onCommit={(value) => {
            if (typeof value !== 'string') return;
            update((draft) => void (draft.theme.states.success = value));
          }}
        />
        <ColorField
          label="Aviso"
          value={theme.states.warning}
          onCommit={(value) => {
            if (typeof value !== 'string') return;
            update((draft) => void (draft.theme.states.warning = value));
          }}
        />
        <ColorField
          label="Error"
          value={theme.states.error}
          onCommit={(value) => {
            if (typeof value !== 'string') return;
            update((draft) => void (draft.theme.states.error = value));
          }}
        />
        <p className={s.hint}>
          Se emiten como <code>--color-success</code>, <code>--color-warning</code> y{' '}
          <code>--color-error</code>: los usa el formulario (campo inválido, confirmación) y la
          cuenta atrás expirada.
        </p>
      </PanelSection>

      <PanelSection title="Estilo visual">
        <SelectField
          label="Estilo visual"
          value={state.spec.theme.style}
          options={VISUAL_STYLES.map((style) => ({
            value: style,
            label: STYLE_LABELS[style] ?? style,
          }))}
          hint="Capa de acabado sobre tu paleta: cambia tipografía, radios, sombras y fotos, pero nunca los colores."
          onChange={(value) =>
            update((draft) => void (draft.theme.style = value as typeof draft.theme.style))
          }
        />
      </PanelSection>

      <PanelSection title="Iluminación">
        <SelectField
          label="Iluminación"
          value={state.spec.theme.lighting ?? 'none'}
          options={LIGHTING_STYLES.map((lighting) => ({
            value: lighting,
            label: LIGHTING_LABELS[lighting] ?? lighting,
          }))}
          hint="Simulación fotográfica sobre todo el diseño: dirección, tono y contraste de un set real. Se pinta como capa, encima de tu paleta."
          onChange={(value) =>
            update((draft) => void (draft.theme.lighting = value as typeof draft.theme.lighting))
          }
        />
      </PanelSection>

      <PanelSection title="Tipografía">
        <FontField
          label="Fuente de títulos"
          value={typo.headingFont}
          onChange={(value) => update((draft) => void (draft.theme.typography.headingFont = value))}
        />
        <FontField
          label="Fuente de texto"
          value={typo.bodyFont}
          onChange={(value) => update((draft) => void (draft.theme.typography.bodyFont = value))}
        />
        <SelectField
          label="Grosor de títulos"
          value={String(typo.headingWeight)}
          options={WEIGHT_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          onChange={(value) => number('headingWeight', 700)(value ?? '700')}
        />
        <SelectField
          label="Grosor de texto"
          value={String(typo.bodyWeight)}
          options={WEIGHT_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          onChange={(value) => number('bodyWeight', 400)(value ?? '400')}
        />
        <SelectField
          label="Escala tipográfica"
          value={typo.scale}
          options={[
            { value: 'compact', label: 'Compacta (más información)' },
            { value: 'normal', label: 'Normal (recomendada)' },
            { value: 'large', label: 'Amplia (más impacto)' },
          ]}
          onChange={(value) =>
            update(
              (draft) =>
                void (draft.theme.typography.scale = value as 'compact' | 'normal' | 'large'),
            )
          }
        />
        <SliderNumberField
          label="Tamaño base del texto"
          value={typo.baseFontSizePx}
          min={14}
          max={22}
          unit=" px"
          hint="Punto de partida del que derivan todos los tamaños."
          onChange={(value) => number('baseFontSizePx', 16)(value)}
        />
      </PanelSection>

      <PanelSection title="Espaciado">
        <PresetRow
          label="Densidad"
          options={DENSITY_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }))}
          value={currentDensityPresetId(spacing)}
          onSelect={(id) => {
            const preset = DENSITY_PRESETS.find((item) => item.id === id);
            if (!preset) return;
            update((draft) =>
              Object.assign(draft.theme.spacing, {
                xs: preset.xs,
                sm: preset.sm,
                md: preset.md,
                lg: preset.lg,
                xl: preset.xl,
                xxl: preset.xxl,
                sectionYPx: preset.sectionYPx,
                sectionXPx: preset.sectionXPx,
              }),
            );
          }}
        />
        <div className={s.twoCols}>
          {spacingField('sectionYPx', 64, 'Altura de secciones', 240)}
          {spacingField('sectionXPx', 16, 'Ancho de secciones', 120)}
        </div>
        <details className={s.advanced}>
          <summary>Avanzado: escala de huecos (XS…XXL)</summary>
          <div className={s.advancedBody}>
            <p className={s.fieldHint}>
              Tamaños de hueco que usan los bloques por defecto: XS casi invisible, XXL enorme. Si
              no lo necesitas, ajústalos con la «Densidad» de arriba.
            </p>
            {spacingField('xs', 4, 'Hueco mínimo (XS)')}
            {spacingField('sm', 8, 'Hueco pequeño (SM)')}
            {spacingField('md', 16, 'Hueco normal (MD)')}
            {spacingField('lg', 24, 'Hueco grande (LG)')}
            {spacingField('xl', 40, 'Hueco muy grande (XL)')}
            {spacingField('xxl', 64, 'Hueco enorme (XXL)')}
          </div>
        </details>
      </PanelSection>

      <PanelSection title="Esquinas de los elementos">
        <PresetRow
          label="Redondeo"
          options={RADIUS_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }))}
          value={currentRadiusPresetId(radius)}
          renderPreview={(id) => {
            const preset = RADIUS_PRESETS.find((item) => item.id === id);
            return <span className={s.presetPreview} style={{ borderRadius: preset?.md ?? 8 }} />;
          }}
          onSelect={(id) => {
            const preset = RADIUS_PRESETS.find((item) => item.id === id);
            if (!preset) return;
            update((draft) =>
              Object.assign(draft.theme.radius, {
                sm: preset.sm,
                md: preset.md,
                lg: preset.lg,
                pill: 999,
              }),
            );
          }}
        />
        <details className={s.advanced}>
          <summary>Avanzado: radios individuales</summary>
          <div className={s.advancedBody}>
            {radiusField('sm', 'Radio pequeño')}
            {radiusField('md', 'Radio medio')}
            {radiusField('lg', 'Radio grande')}
          </div>
        </details>
      </PanelSection>

      <PanelSection title="Sombras">
        <PresetRow
          label="Estilo de sombra"
          options={SHADOW_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }))}
          value={currentShadowPresetId(shadow)}
          renderPreview={(id) => {
            const preset = SHADOW_PRESETS.find((item) => item.id === id);
            return <span className={s.presetPreview} style={{ boxShadow: preset?.lg ?? 'none' }} />;
          }}
          onSelect={(id) => {
            const preset = SHADOW_PRESETS.find((item) => item.id === id);
            if (!preset) return;
            update(
              (draft) =>
                void (draft.theme.shadow = { sm: preset.sm, md: preset.md, lg: preset.lg }),
            );
          }}
        />
        <details className={s.advanced}>
          <summary>Avanzado: editar la sombra a tu gusto</summary>
          <div className={s.advancedBody}>
            <SelectField
              label="Qué sombra editar"
              value={shadowLevel}
              options={[
                { value: 'sm', label: 'Pequeña (elementos sueltos)' },
                { value: 'md', label: 'Media (tarjetas)' },
                { value: 'lg', label: 'Grande (bloques destacados)' },
              ]}
              onChange={(value) => setShadowLevel((value ?? 'md') as 'sm' | 'md' | 'lg')}
            />
            <ShadowEditor
              value={shadow[shadowLevel]}
              onChange={(css) => update((draft) => void (draft.theme.shadow[shadowLevel] = css))}
            />
          </div>
        </details>
      </PanelSection>
    </>
  );
}

// ── Header ───────────────────────────────────────────────────────────────────

function HeaderForm() {
  const { state } = useBuilder();
  const update = useUpdate('Menú superior');
  const header = state.spec.header;
  const palette = state.spec.theme.palette;

  return (
    <>
      <PanelSection title="Menú superior">
        <SelectField
          label="Composición"
          value={header.layout}
          options={[
            { value: 'top', label: 'Superior horizontal' },
            { value: 'floating', label: 'Barra flotante (tipo app)' },
            { value: 'angled', label: 'Esquinado (hover)' },
            { value: 'mega', label: 'Mega menú (desplegable con columnas)' },
            { value: 'sidebar', label: 'Lateral (rail que se despliega)' },
            { value: 'bottom', label: 'Inferior (estilo barra del sistema)' },
            { value: 'minimal', label: 'Mínimo' },
          ]}
          hint="El rail lateral se muestra estrecho y se despliega al pasar el ratón."
          onChange={(value) =>
            update((draft) => void (draft.header.layout = value as typeof draft.header.layout))
          }
        />
        {header.layout === 'sidebar' && (
          <SelectField
            label="Posición del lateral"
            value={header.sidebarPosition}
            options={[
              { value: 'left', label: 'Izquierda' },
              { value: 'right', label: 'Derecha' },
            ]}
            onChange={(value) =>
              update(
                (draft) =>
                  void (draft.header.sidebarPosition =
                    value as typeof draft.header.sidebarPosition),
              )
            }
          />
        )}
        <CheckboxField
          label="Pegajoso al hacer scroll"
          checked={header.sticky}
          onChange={(checked) => update((draft) => void (draft.header.sticky = checked))}
        />
        <CheckboxField
          label="Transparente al principio de la página"
          hint="El menú empieza sin fondo (se ve el hero por detrás) y gana fondo sólido al hacer el primer scroll."
          checked={header.transparentOnTop}
          onChange={(checked) => update((draft) => void (draft.header.transparentOnTop = checked))}
        />
        <SelectField
          label="Animación de los enlaces (al pasar el ratón)"
          value={header.itemAnimation?.type ?? 'none'}
          options={[
            { value: 'none', label: 'Ninguna' },
            { value: 'lift', label: 'Elevación' },
            { value: 'scale', label: 'Escala' },
            { value: 'glow', label: 'Resplandor' },
            { value: 'tilt', label: 'Inclinación 3D' },
            { value: 'shine', label: 'Destello' },
            { value: 'underline', label: 'Subrayado creciente' },
            { value: 'border-draw', label: 'Borde de acento' },
          ]}
          onChange={(value) =>
            update((draft) => {
              if (!value || value === 'none') delete draft.header.itemAnimation;
              else
                draft.header.itemAnimation = {
                  type: value as never,
                  durationMs: 200,
                  easing: 'ease',
                  intensity: 0.5,
                };
            })
          }
        />
        <SelectField
          label="Menú móvil"
          value={header.mobileMenu}
          options={[
            { value: 'hamburger-overlay', label: 'Hamburguesa con panel' },
            { value: 'dropdown', label: 'Desplegable' },
            { value: 'hidden', label: 'Oculto' },
          ]}
          onChange={(value) =>
            update(
              (draft) => void (draft.header.mobileMenu = value as typeof draft.header.mobileMenu),
            )
          }
        />
      </PanelSection>

      <PanelSection title="Elementos del menú">
        <FieldsForm
          fields={HEADER_MENU_FIELDS}
          value={{ items: header.items }}
          onChange={(next) =>
            update((draft) => {
              draft.header.items = (next as { items: NavItem[] }).items;
            })
          }
        />
        <p className={s.hint}>
          En cada elemento puedes añadir un <strong>submenú</strong>. Usa enlaces como
          {' #precios'} para saltos dentro de la página.
        </p>
      </PanelSection>

      <PanelSection title="Marca">
        <TextField
          label="Nombre"
          value={header.brand.name}
          onCommit={(v) => typeof v === 'string' && update((d) => void (d.header.brand.name = v))}
        />
        <TextField
          label="Enlace"
          value={header.brand.href}
          onCommit={(v) => typeof v === 'string' && update((d) => void (d.header.brand.href = v))}
        />
        <TextField
          label="URL del logo (opcional)"
          value={header.brand.logoUrl}
          onCommit={(v) => update((d) => void (d.header.brand.logoUrl = v as string | undefined))}
        />
        <ColorField
          label="Color de la marca"
          hint="Así se ve hoy. Vacío = color del texto."
          value={header.brandColor ?? palette.text ?? '#111827'}
          onCommit={(v) => typeof v === 'string' && update((d) => void (d.header.brandColor = v))}
        />
        <ColorField
          label="Color de fondo del menú"
          hint="Así se ve hoy. Vacío = superficie de la paleta."
          value={header.backgroundColor ?? palette.surface}
          onCommit={(v) =>
            typeof v === 'string' && update((d) => void (d.header.backgroundColor = v))
          }
        />
        <ColorField
          label="Color de los enlaces"
          hint="Así se ve hoy. Vacío = color normal del texto."
          value={header.linkColor ?? palette.text ?? '#111827'}
          onCommit={(v) => typeof v === 'string' && update((d) => void (d.header.linkColor = v))}
        />
        <ButtonRow>
          <button
            type="button"
            className={s.ghostButton}
            onClick={() =>
              update((d) => {
                delete d.header.backgroundColor;
                delete d.header.linkColor;
                delete d.header.brandColor;
              })
            }
          >
            ↺ Restablecer colores (paleta)
          </button>
        </ButtonRow>
      </PanelSection>

      <PanelSection title="Botón de acción">
        {header.cta ? (
          <>
            <TextField
              label="Texto"
              value={header.cta.label}
              onCommit={(v) =>
                typeof v === 'string' &&
                update((d) => d.header.cta && void (d.header.cta.label = v))
              }
            />
            <TextField
              label="Enlace"
              value={header.cta.href}
              onCommit={(v) =>
                typeof v === 'string' && update((d) => d.header.cta && void (d.header.cta.href = v))
              }
            />
            <SelectField
              label="Estilo"
              value={header.cta.variant}
              options={BUTTON_VARIANT_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
              onChange={(value) =>
                update(
                  (d) =>
                    d.header.cta &&
                    void (d.header.cta.variant = value as NonNullable<
                      typeof d.header.cta
                    >['variant']),
                )
              }
            />
            <SelectField
              label="Forma"
              value={header.cta.shape ?? 'theme'}
              options={[
                { value: 'theme', label: 'Del tema (radio global)' },
                { value: 'rect', label: 'Rectangular' },
                { value: 'rounded', label: 'Redondeado' },
                { value: 'pill', label: 'Píldora' },
                { value: 'circle', label: 'Circular (ideal con icono)' },
                { value: 'tag', label: 'Etiqueta' },
                { value: 'bubble', label: 'Burbuja' },
              ]}
              onChange={(value) =>
                update(
                  (d) =>
                    d.header.cta &&
                    void (d.header.cta.shape = value as NonNullable<typeof d.header.cta>['shape']),
                )
              }
            />
            <ColorField
              label="Color del botón"
              hint="Así se ve hoy. Vacío = color de tu paleta (sigue los cambios automáticamente)."
              value={header.cta.color ?? palette.primary}
              onCommit={(v) =>
                typeof v === 'string' &&
                update((d) => d.header.cta && void (d.header.cta.color = v))
              }
            />
            <ButtonColorRow
              value={header.cta.color}
              onPick={(color) =>
                update((d) => {
                  if (!d.header.cta) return;
                  if (color) d.header.cta.color = color;
                  else delete d.header.cta.color;
                })
              }
            />
            <ColorField
              label="Color al pasar el ratón"
              hint="Así se ve hoy. Vacío = oscurece el color del botón automáticamente."
              value={header.cta.hoverColor ?? header.cta.color ?? palette.primary}
              onCommit={(v) =>
                typeof v === 'string' &&
                update((d) => d.header.cta && void (d.header.cta.hoverColor = v))
              }
            />
            <SliderNumberField
              label="Opacidad del color al pasar el ratón"
              hint="100% = color sólido; menos = se ve el fondo a través del hover."
              value={Math.round((header.cta.hoverOpacity ?? 1) * 100)}
              min={10}
              max={100}
              step={5}
              unit=" %"
              onChange={(v) =>
                update((d) => {
                  if (!d.header.cta) return;
                  const pct = Number(v ?? 100);
                  if (pct >= 100) delete d.header.cta.hoverOpacity;
                  else d.header.cta.hoverOpacity = Math.round(pct) / 100;
                })
              }
            />
            <PaletteSwatches
              label="Colores de tu paleta para el botón"
              colors={[palette.primary, palette.secondary, palette.accent]}
              onPick={(color) => update((d) => d.header.cta && void (d.header.cta.color = color))}
            />
            <ButtonRow>
              <button
                type="button"
                className={s.ghostButton}
                title="Vuelve a los colores de la paleta"
                onClick={() =>
                  update((d) => {
                    if (!d.header.cta) return;
                    delete d.header.cta.color;
                    delete d.header.cta.hoverColor;
                    delete d.header.cta.hoverOpacity;
                  })
                }
              >
                ↺ Restablecer colores (paleta)
              </button>
            </ButtonRow>
            <IconField
              label="Icono del botón"
              value={header.cta.icon}
              onChange={(v) => update((d) => d.header.cta && void (d.header.cta.icon = v))}
            />
            <div className={s.field}>
              <span className={s.fieldLabel}>Así se ve (pasa el ratón para probar el hover)</span>
              <div className={s.ctaPreview}>
                <Button {...header.cta} />
              </div>
            </div>
            <ButtonRow>
              <DangerButton onClick={() => update((d) => void (d.header.cta = undefined))}>
                Quitar botón
              </DangerButton>
            </ButtonRow>
          </>
        ) : (
          <ButtonRow>
            <button
              type="button"
              className={s.ghostButton}
              onClick={() =>
                update(
                  (d) =>
                    void (d.header.cta = {
                      id: newId('cta'),
                      label: 'Empezar',
                      href: '#',
                      variant: 'solid',
                      size: 'md',
                      shape: 'theme',
                      newTab: false,
                    }),
                )
              }
            >
              + Añadir botón
            </button>
          </ButtonRow>
        )}
      </PanelSection>

      <AnimationPicker
        allowEntrance={false}
        value={header.itemAnimation ? { hover: header.itemAnimation } : undefined}
        onChange={(next) =>
          update((d) => void (d.header.itemAnimation = normalizeHover(next?.hover)))
        }
      />
    </>
  );
}

// ── Footer ───────────────────────────────────────────────────────────────────

// ── Filas de columnas del pie ───────────────────────────────────────────────

/**
 * Editor de las filas de columnas del pie: cada fila es una lista de
 * columnas (con sus enlaces) y se pinta como un grid propio en la preview.
 * Sustituye al antiguo campo `columns` plano del formulario genérico.
 */
function FooterRowsEditor() {
  const update = useUpdate('Filas del pie');
  const rows = useBuilder().state.spec.footer.rows;

  const mutateRows = (mutate: (draft: typeof rows) => void): void => {
    update((draft) => mutate(draft.footer.rows));
  };

  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>Filas de columnas ({rows.length})</span>

      {rows.map((row, index) => (
        <div
          key={row.id ?? `fila-${index}`}
          className={s.listItem}
          role="group"
          aria-label={`Fila ${index + 1}`}
        >
          <div className={s.listItemHeader}>
            <span className={s.listItemIndex}>Fila {index + 1}</span>
            <button
              type="button"
              className={s.treeMini}
              title="Subir fila"
              aria-label={`Subir la fila ${index + 1}`}
              disabled={index === 0}
              onClick={() =>
                mutateRows((draft) => {
                  const [moved] = draft.splice(index, 1);
                  if (moved) draft.splice(index - 1, 0, moved);
                })
              }
            >
              ↑
            </button>
            <button
              type="button"
              className={s.treeMini}
              title="Bajar fila"
              aria-label={`Bajar la fila ${index + 1}`}
              disabled={index === rows.length - 1}
              onClick={() =>
                mutateRows((draft) => {
                  const [moved] = draft.splice(index, 1);
                  if (moved) draft.splice(index + 1, 0, moved);
                })
              }
            >
              ↓
            </button>
            <button
              type="button"
              className={s.treeMiniDanger}
              title="Eliminar fila"
              aria-label={`Eliminar la fila ${index + 1}`}
              onClick={() => mutateRows((draft) => void draft.splice(index, 1))}
            >
              ✕
            </button>
          </div>
          <ListEditor
            path={`rows.${index}.columns`}
            field={FOOTER_COLUMN_LIST}
            value={row.columns}
            onChange={(next) =>
              mutateRows((draft) => {
                const target = draft[index];
                if (target) target.columns = next as typeof target.columns;
              })
            }
          />
        </div>
      ))}

      <button
        type="button"
        className={s.ghostButton}
        disabled={rows.length >= 5}
        onClick={() =>
          mutateRows((draft) => {
            draft.push({
              columns: [
                {
                  id: newId('footer-col'),
                  title: 'Nueva columna',
                  links: [],
                  contentAlign: 'start',
                },
              ],
            });
          })
        }
      >
        + Añadir fila
      </button>
      {rows.length > 1 && (
        <p className={s.hint}>
          Con varias filas cada una es su propio grid: «Columnas por fila» solo aplica con una.
        </p>
      )}
    </div>
  );
}

function FooterForm() {
  const { state } = useBuilder();
  const update = useUpdate('Pie de página');
  const footer = state.spec.footer;

  return (
    <PanelSection title="Pie de página">
      <FieldsForm
        fields={FOOTER_FIELDS}
        value={state.spec.footer}
        onChange={(next) =>
          update((draft) => {
            draft.footer = next as typeof draft.footer;
          })
        }
      />
      <FooterRowsEditor />
      <BackgroundEditor
        background={footer.background}
        onChange={(next) => update((draft) => void (draft.footer.background = next))}
        title="Fondo del pie — color, degradado, imagen o interactivo"
      />
      <ColorField
        label="Color de los títulos"
        hint="Así se ve hoy. Vacío = color normal del texto."
        value={footer.titleColor ?? ''}
        onCommit={(v) =>
          update((draft) => {
            if (typeof v === 'string') draft.footer.titleColor = v;
            else delete draft.footer.titleColor;
          })
        }
      />
      <ColorField
        label="Color de los enlaces"
        hint="Así se ve hoy. Vacío = color atenuado de la paleta."
        value={footer.linkColor ?? ''}
        onCommit={(v) =>
          update((draft) => {
            if (typeof v === 'string') draft.footer.linkColor = v;
            else delete draft.footer.linkColor;
          })
        }
      />
      <PaletteSwatches
        label="Colores de tu paleta"
        colors={[
          state.spec.theme.palette.primary,
          state.spec.theme.palette.secondary,
          state.spec.theme.palette.accent,
        ]}
        onPick={(color) =>
          update((draft) => {
            draft.footer.linkColor = color;
          })
        }
      />
      <ButtonRow>
        <button
          type="button"
          className={s.ghostButton}
          onClick={() =>
            update((draft) => {
              delete draft.footer.titleColor;
              delete draft.footer.linkColor;
            })
          }
        >
          ↺ Restablecer colores (paleta)
        </button>
      </ButtonRow>
      <p className={s.hint}>
        Cada columna puede tener varios enlaces; el newsletter usa el email como campo de ejemplo
        (sin envío hasta conectar un servicio).
      </p>
    </PanelSection>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

function PageForm({ pageId }: { pageId: string }) {
  const { state, dispatch } = useBuilder();
  const update = useUpdate('Página');
  const page = state.spec.pages.find((item) => item.id === pageId);

  if (!page) return null;

  const otherPaths = state.spec.pages.filter((item) => item.id !== pageId).map((item) => item.path);

  const commitName = (value: string | number | undefined): void => {
    const name = String(value ?? '').trim();
    if (!name || name === page.name) return;
    update((draft) => {
      const target = draft.pages.find((item) => item.id === pageId);
      if (target) target.name = name.slice(0, 60);
    });
  };

  const commitPath = (value: string | number | undefined): void => {
    const path = uniquePagePath(normalizePagePath(String(value ?? page.path)), otherPaths);
    if (path === page.path) return;
    update((draft) => {
      const target = draft.pages.find((item) => item.id === pageId);
      if (target) target.path = path;
    });
  };

  const duplicate = (): void => {
    let clonedId: string | null = null;
    update((draft) => {
      const index = draft.pages.findIndex((item) => item.id === pageId);
      const source = draft.pages[index];
      if (!source) return;
      const clone = structuredClone(source);
      reassignIds(clone);
      clone.name = `${source.name} (copia)`.slice(0, 60);
      clone.path = uniquePagePath(
        `${source.path}-copia`,
        draft.pages.map((item) => item.path),
      );
      clonedId = clone.id;
      draft.pages.splice(index + 1, 0, clone);
    });
    if (clonedId) {
      dispatch({ type: 'page', pageId: clonedId });
    }
  };

  const remove = (): void => {
    if (
      !window.confirm(
        `¿Eliminar la página «${page.name}»? Sus ${page.sections.length} secciones se perderán.`,
      )
    ) {
      return;
    }
    update((draft) => {
      draft.pages = draft.pages.filter((item) => item.id !== pageId);
    });
    // Vuelve a la portada: la página activa ya no existe.
    dispatch({ type: 'page', pageId: null });
  };

  return (
    <>
      <PanelSection title={`Página · ${page.name}`}>
        <TextField
          label="Nombre"
          value={page.name}
          hint="Como aparece en el editor y en el menú."
          onCommit={commitName}
        />
        <TextField
          label="Ruta (URL)"
          value={page.path}
          hint={`Dirección pública: example.com${page.path} — la portada siempre es «/».`}
          onCommit={commitPath}
        />
        <p className={s.hint}>
          Esta página tiene {page.sections.length} sección
          {page.sections.length === 1 ? '' : 'es'}. Su menú superior y su pie son los del sitio
          global.
        </p>
        <ButtonRow>
          <button type="button" className={s.ghostButton} onClick={duplicate}>
            Duplicar página
          </button>
          <DangerButton onClick={remove}>Eliminar página</DangerButton>
        </ButtonRow>
      </PanelSection>
    </>
  );
}

// ── Section ──────────────────────────────────────────────────────────────────

function SectionForm({ sectionId }: { sectionId: string }) {
  const { state, dispatch } = useBuilder();
  const update = useUpdate('Sección');
  const [copied, setCopied] = useState(false);
  const section = findSection(state.spec, sectionId);
  const owner = sectionsOwner(state.spec, sectionId);
  const sectionNumber = (owner?.findIndex((item) => item.id === sectionId) ?? -1) + 1;

  if (!section || !owner) return null;

  /**
   * Copia la sección al portapapeles como JSON con marcador: se puede pegar
   * en OTRA página o en OTRO diseño (el pegado revalida con el schema y
   * regenera los ids).
   */
  const copyToClipboard = async (): Promise<void> => {
    const original = findSection(state.source, sectionId);
    if (!original) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ kind: 'dsg-section', version: 1, section: original }),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.alert('No se pudo escribir en el portapapeles.');
    }
  };

  const patch = (mutate: (target: SectionDraft) => void): void => {
    update((draft) => {
      const target = findSection(draft, sectionId);
      if (target) mutate(target);
    });
  };

  const move = (delta: number): void => {
    update((draft) => {
      // Opera sobre la lista que CONTIENE la sección (portada o página activa).
      const sections = sectionsOwner(draft, sectionId);
      if (!sections) return;
      moveItem(
        sections,
        sections.findIndex((i) => i.id === sectionId),
        delta,
      );
    });
  };

  const moveRow = (index: number, delta: number): void => {
    patch((target) => moveItem(target.rows, index, delta));
  };

  const removeRow = (rowId: string): void => {
    if (section.rows.length <= 1) {
      window.alert(
        'No se puede eliminar: la sección necesita al menos una fila. Si quieres eliminarla, usa «Eliminar» en la propia sección.',
      );
      return;
    }
    update((draft) => {
      const target = findSection(draft, sectionId);
      if (target) target.rows = target.rows.filter((item) => item.id !== rowId);
    });
  };

  const duplicate = (): void => {
    // Ids generados ANTES del dispatch: el reducer de useReducer no corre
    // sincrónicamente (nada escrito dentro de mutate es legible fuera).
    const owner = sectionsOwner(state.source, sectionId);
    const index = owner?.findIndex((item) => item.id === sectionId) ?? -1;
    const source = owner?.[index];
    if (!source) return;
    const clone = structuredClone(source);
    // Regenera TODOS los ids (incluidos los anidados, p. ej. los botones de
    // un grupo): sin esto parseDesignSpec rechaza la mutación en silencio.
    reassignIds(clone);

    update((draft) => {
      const list = sectionsOwner(draft, sectionId);
      const target = list?.findIndex((item) => item.id === sectionId) ?? -1;
      if (list && target >= 0) list.splice(target + 1, 0, clone);
    });
    // Selecciona la copia para que el usuario vea al instante qué ha duplicado.
    dispatch({ type: 'select', selection: { kind: 'section', id: clone.id } });
  };

  const remove = (): void => {
    update((draft) => {
      const sections = sectionsOwner(draft, sectionId);
      if (!sections) return;
      const index = sections.findIndex((item) => item.id === sectionId);
      if (index >= 0) sections.splice(index, 1);
    });
  };

  return (
    <>
      <PanelSection
        title={`Sección ${sectionNumber} · ${SECTION_KIND_LABELS[section.kind] ?? section.kind}`}
      >
        <SelectField
          label="Tipo"
          value={section.kind}
          options={SECTION_KINDS.map((kind) => ({
            value: kind,
            label: SECTION_KIND_LABELS[kind] ?? kind,
          }))}
          onChange={(value) =>
            patch((target) => void (target.kind = value as SectionDraft['kind']))
          }
        />
        <SelectField
          label="Ancho"
          value={section.width}
          options={[
            { value: 'contained', label: 'Contenido (con tope)' },
            { value: 'full', label: 'A todo el ancho' },
          ]}
          onChange={(value) =>
            patch((target) => void (target.width = value as SectionDraft['width']))
          }
        />
        <SelectField
          label="Altura"
          value={section.minHeight ?? 'auto'}
          options={[
            { value: 'auto', label: 'Automática (según el contenido)' },
            { value: 'screen', label: 'Pantalla completa (100dvh)' },
          ]}
          hint="Pantalla completa: la sección ocupa todo el alto y centra su contenido (hero a página completa)."
          onChange={(value) =>
            patch((target) => void (target.minHeight = value as SectionDraft['minHeight']))
          }
        />
        <SelectField
          label="Parallax de scroll"
          value={section.parallax ? 'si' : 'no'}
          options={[
            { value: 'no', label: 'Desactivado' },
            { value: 'si', label: 'Sí — las filas se desplazan a distinta velocidad' },
          ]}
          hint="Efecto cinematográfico al hacer scroll (CSS puro; si el navegador no lo soporta, no pasa nada)."
          onChange={(value) => patch((target) => void (target.parallax = value === 'si'))}
        />
        <div className={s.twoCols}>
          <SliderNumberField
            label="Altura interna"
            value={section.padding?.topBottomPx}
            min={0}
            max={240}
            unit=" px"
            hint="Vacío = usa el espaciado global."
            onChange={(v) =>
              patch((target) => {
                target.padding = { ...target.padding, topBottomPx: v as number | undefined };
              })
            }
          />
          <SliderNumberField
            label="Ancho interno"
            value={section.padding?.leftRightPx}
            min={0}
            max={160}
            unit=" px"
            onChange={(v) =>
              patch((target) => {
                target.padding = { ...target.padding, leftRightPx: v as number | undefined };
              })
            }
          />
        </div>
        <ButtonRow>
          <button type="button" className={s.iconButton} onClick={() => move(-1)} title="Subir">
            ↑
          </button>
          <button type="button" className={s.iconButton} onClick={() => move(1)} title="Bajar">
            ↓
          </button>
          <button type="button" className={s.ghostButton} onClick={duplicate}>
            Duplicar
          </button>
          <button
            type="button"
            className={s.ghostButton}
            title="Copiar la sección al portapapeles (se pega en otras páginas o diseños)"
            onClick={() => void copyToClipboard()}
          >
            {copied ? '✓ Copiado' : 'Copiar'}
          </button>
          <DangerButton onClick={remove}>Eliminar</DangerButton>
        </ButtonRow>
      </PanelSection>

      <BackgroundEditor
        background={section.background}
        onChange={(next) => patch((target) => void (target.background = next))}
        title="Fondo de la sección — color, degradado, imagen o interactivo"
      />

      <PanelSection title={`Filas (${section.rows.length})`}>
        <div className={s.rowList}>
          {section.rows.map((row, index) => (
            <div key={row.id} className={s.rowListItem}>
              <button
                type="button"
                className={s.rowListItemName}
                onClick={() =>
                  dispatch({ type: 'select', selection: { kind: 'row', sectionId, id: row.id } })
                }
              >
                Fila {index + 1} · {row.columns.length} col.
              </button>
              <button
                type="button"
                className={s.treeMini}
                title="Añadir columna a esta fila"
                onClick={() =>
                  patch((target) => {
                    const targetRow = target.rows[index];
                    if (!targetRow) return;
                    targetRow.columns.push({
                      id: newId('columna'),
                      span: 12,
                      hideOn: [],
                      verticalAlign: 'start',
                      contentAlign: 'stretch',
                      components: [createDefaultComponent('text')],
                    });
                  })
                }
              >
                +col
              </button>
              <button
                type="button"
                className={s.treeMini}
                title="Subir fila"
                onClick={() => moveRow(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className={s.treeMini}
                title="Bajar fila"
                onClick={() => moveRow(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className={s.treeMiniDanger}
                title="Eliminar fila"
                onClick={() => removeRow(row.id)}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <ButtonRow>
          <button
            type="button"
            className={s.ghostButton}
            onClick={() =>
              patch((target) => {
                target.rows.push({
                  id: newId('fila'),
                  stackBelow: 'mobile',
                  columns: [
                    {
                      id: newId('columna'),
                      span: 12,
                      hideOn: [],
                      verticalAlign: 'start',
                      contentAlign: 'stretch',
                      components: [createDefaultComponent('heading')],
                    },
                  ],
                });
              })
            }
          >
            + Añadir fila
          </button>
        </ButtonRow>
      </PanelSection>

      <AnimationPicker
        allowHover={false}
        value={section.animation}
        onChange={(next) => patch((target) => void (target.animation = normalizeAnimation(next)))}
      />
    </>
  );
}

// ── Background editor ────────────────────────────────────────────────────────

function BackgroundEditor({
  background,
  onChange,
  title = 'Fondo — color, degradado, imagen o interactivo',
}: {
  background: SectionDraft['background'];
  onChange: (next: SectionDraft['background']) => void;
  title?: string;
}) {
  const { state } = useBuilder();
  const palette = state.spec.theme.palette;
  const type = background?.type ?? '';

  const setBackground = (next: SectionDraft['background']): void => {
    onChange(next);
  };

  const patchBackground = (
    mutate: (draft: NonNullable<SectionDraft['background']>) => void,
  ): void => {
    if (!background) return;
    const draft = structuredClone(background);
    mutate(draft);
    onChange(draft);
  };

  const quickColors = [
    palette.primary,
    palette.secondary,
    palette.accent,
    palette.background,
    palette.surface,
  ];

  return (
    <PanelSection title={title}>
      <SelectField
        label="Tipo de fondo"
        value={type}
        options={[
          { value: '', label: 'Heredar de la página' },
          { value: 'color', label: 'Color plano' },
          { value: 'gradient', label: 'Degradado' },
          { value: 'image', label: 'Imagen' },
          { value: 'interactive', label: '¡Interactivo con el ratón!' },
        ]}
        onChange={(value) => {
          if (!value) {
            setBackground(undefined);
            return;
          }
          if (value === 'color') {
            setBackground({ type: 'color', color: palette.surface });
          } else if (value === 'gradient') {
            setBackground({
              type: 'gradient',
              gradient: {
                type: 'linear',
                angle: 135,
                stops: [{ color: palette.primary }, { color: palette.accent, position: 100 }],
              },
            });
          } else if (value === 'image') {
            setBackground({
              type: 'image',
              src: 'https://placehold.co/1600x900',
              size: 'cover',
              position: 'center',
              fixed: false,
            });
          } else {
            setBackground({
              type: 'interactive',
              effect: 'spotlight',
              intensity: 0.5,
              speed: 0.5,
            });
          }
        }}
      />

      {background?.type === 'color' && (
        <>
          <ColorField
            label="Color"
            value={background.color}
            onCommit={(v) =>
              typeof v === 'string' &&
              patchBackground((bg) => {
                if (bg.type !== 'color') return;
                bg.color = v;
              })
            }
          />
          <PaletteSwatches
            label="Colores de tu paleta"
            colors={quickColors}
            onPick={(color) =>
              patchBackground((bg) => {
                if (bg.type !== 'color') return;
                bg.color = color;
              })
            }
          />
        </>
      )}

      {background?.type === 'gradient' && (
        <>
          <SelectField
            label="Forma"
            value={background.gradient.type}
            options={[
              { value: 'linear', label: 'Lineal' },
              { value: 'radial', label: 'Radial (desde el centro)' },
              { value: 'conic', label: 'Cónica (giratoria)' },
            ]}
            onChange={(value) =>
              patchBackground((bg) => {
                if (bg.type !== 'gradient') return;
                bg.gradient.type = value as 'linear' | 'radial' | 'conic';
              })
            }
          />
          {background.gradient.type !== 'radial' && (
            <SliderNumberField
              label="Ángulo"
              value={background.gradient.angle}
              min={0}
              max={360}
              unit="°"
              onChange={(v) =>
                patchBackground((bg) => {
                  if (bg.type !== 'gradient') return;
                  bg.gradient.angle = Number(v ?? 135);
                })
              }
            />
          )}
          <ColorField
            label="Color inicial"
            value={background.gradient.stops[0]?.color}
            onCommit={(v) =>
              typeof v === 'string' &&
              patchBackground((bg) => {
                if (bg.type !== 'gradient' || !bg.gradient.stops[0]) return;
                bg.gradient.stops[0].color = v;
              })
            }
          />
          <ColorField
            label="Color final"
            value={background.gradient.stops[1]?.color}
            onCommit={(v) =>
              typeof v === 'string' &&
              patchBackground((bg) => {
                if (bg.type !== 'gradient' || !bg.gradient.stops[1]) return;
                bg.gradient.stops[1].color = v;
              })
            }
          />
          <PaletteSwatches
            label="Colores de tu paleta"
            colors={quickColors}
            onPick={(color) =>
              patchBackground((bg) => {
                if (bg.type !== 'gradient' || !bg.gradient.stops[0]) return;
                bg.gradient.stops[0].color = color;
              })
            }
          />
        </>
      )}

      {background?.type === 'image' && (
        <>
          <div className={s.fieldBlock}>
            <TextField
              label="URL de la imagen"
              value={background.src}
              onCommit={(v) =>
                typeof v === 'string' &&
                patchBackground((bg) => {
                  if (bg.type !== 'image') return;
                  bg.src = v;
                })
              }
            />
            <UploadButton
              onUploaded={(url) =>
                patchBackground((bg) => {
                  if (bg.type !== 'image') return;
                  bg.src = url;
                })
              }
            />
          </div>
          <div className={s.twoCols}>
            <SelectField
              label="Encaje"
              value={background.size}
              options={[
                { value: 'cover', label: 'Cubrir (recorta)' },
                { value: 'contain', label: 'Contener (cabe entera)' },
              ]}
              onChange={(value) =>
                patchBackground((bg) => {
                  if (bg.type !== 'image') return;
                  bg.size = value as 'cover' | 'contain';
                })
              }
            />
            <SelectField
              label="Posición"
              value={background.position}
              options={[
                { value: 'center', label: 'Centro' },
                { value: 'top', label: 'Arriba' },
                { value: 'bottom', label: 'Abajo' },
                { value: 'left', label: 'Izquierda' },
                { value: 'right', label: 'Derecha' },
              ]}
              onChange={(value) =>
                patchBackground((bg) => {
                  if (bg.type !== 'image') return;
                  bg.position = value ?? 'center';
                })
              }
            />
          </div>
          <CheckboxField
            label="Efecto fijo (parallax)"
            checked={background.fixed}
            onChange={(checked) =>
              patchBackground((bg) => {
                if (bg.type !== 'image') return;
                bg.fixed = checked;
              })
            }
          />
          <OverlayFields
            overlay={background.overlay}
            onChange={(overlay) =>
              patchBackground((bg) => {
                if (bg.type !== 'image') return;
                bg.overlay = overlay
                  ? {
                      type: overlay.type ?? 'gradient',
                      direction: overlay.direction ?? 'to-right',
                      color: overlay.color ?? '#000000',
                      intensity: overlay.intensity ?? 0.5,
                      colorTo: overlay.colorTo,
                    }
                  : undefined;
              })
            }
          />
        </>
      )}

      {background?.type === 'interactive' && (
        <>
          <SelectField
            label="Efecto"
            value={background.effect}
            options={BACKGROUND_EFFECTS.map((entry) => ({
              value: entry.id,
              label: `${entry.name} — ${entry.description}`,
            }))}
            onChange={(value) =>
              patchBackground((bg) => {
                if (bg.type !== 'interactive') return;
                bg.effect = value as InteractiveEffect;
              })
            }
          />
          <div className={s.twoCols}>
            <SliderNumberField
              label="Intensidad"
              value={background.intensity}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) =>
                patchBackground((bg) => {
                  if (bg.type !== 'interactive') return;
                  bg.intensity = Number(v ?? 0.5);
                })
              }
            />
            <SliderNumberField
              label="Velocidad"
              value={background.speed}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) =>
                patchBackground((bg) => {
                  if (bg.type !== 'interactive') return;
                  bg.speed = Number(v ?? 0.5);
                })
              }
            />
          </div>
          <ColorField
            label="Color del efecto (luces, puntos, ondas…)"
            value={background.effectColor ?? palette.primary}
            onCommit={(v) =>
              typeof v === 'string' &&
              patchBackground((bg) => {
                if (bg.type !== 'interactive') return;
                bg.effectColor = v;
              })
            }
          />
          {background.effectColor !== undefined && (
            <button
              type="button"
              className={s.ghostButton}
              title="Vuelve al color principal de la paleta, que cambia solo al cambiar de paleta"
              onClick={() =>
                patchBackground((bg) => {
                  if (bg.type !== 'interactive') return;
                  delete bg.effectColor;
                })
              }
            >
              ↺ Seguir la paleta (automático)
            </button>
          )}
          <ColorField
            label="Color de fondo del efecto (detrás de todo)"
            hint="Pintado bajo el efecto. Útil si el efecto se ve poco sobre el fondo de la página."
            value={background.baseColor ?? ''}
            onCommit={(v) =>
              typeof v === 'string' &&
              patchBackground((bg) => {
                if (bg.type !== 'interactive') return;
                bg.baseColor = v;
              })
            }
          />
          {background.baseColor !== undefined && (
            <button
              type="button"
              className={s.ghostButton}
              title="Quita el color de fondo para que se vea el de la página"
              onClick={() =>
                patchBackground((bg) => {
                  if (bg.type !== 'interactive') return;
                  delete bg.baseColor;
                })
              }
            >
              ↺ Sin color de fondo (hereda la página)
            </button>
          )}
          <PaletteSwatches
            label="Colores de tu paleta"
            colors={quickColors}
            onPick={(color) =>
              patchBackground((bg) => {
                if (bg.type !== 'interactive') return;
                bg.effectColor = color;
              })
            }
          />
        </>
      )}
    </PanelSection>
  );
}

type InteractiveEffect = (typeof BACKGROUND_EFFECTS)[number]['id'];

function OverlayFields({
  overlay,
  onChange,
}: {
  overlay: ImageOverlayInput | undefined;
  onChange: (next: ImageOverlayInput | undefined) => void;
}) {
  const current: ImageOverlayInput = overlay ?? {};

  return (
    <>
      <SelectField
        label="Sombreado"
        value={current.type ?? 'gradient'}
        options={[
          { value: 'gradient', label: 'Degradado' },
          { value: 'duotone', label: 'Duotono' },
          { value: 'vignette', label: 'Viñeta' },
        ]}
        onChange={(value) =>
          onChange({ ...current, type: (value ?? 'gradient') as ImageOverlayInput['type'] })
        }
      />
      <SelectField
        label="Dirección"
        value={current.direction ?? 'to-right'}
        options={[
          { value: 'to-right', label: 'Lateral →' },
          { value: 'to-left', label: '← Lateral' },
          { value: 'to-bottom', label: 'Vertical ↓' },
          { value: 'to-top', label: '↑ Vertical' },
          { value: 'to-bottom-right', label: 'Diagonal ↘' },
          { value: 'to-bottom-left', label: 'Diagonal ↙' },
          { value: 'to-top-right', label: 'Diagonal ↗' },
          { value: 'to-top-left', label: 'Diagonal ↖' },
          { value: 'center', label: 'Radial' },
        ]}
        onChange={(value) =>
          onChange({
            ...current,
            direction: (value ?? 'to-right') as ImageOverlayInput['direction'],
          })
        }
      />
      <ColorField
        label="Color del sombreado"
        value={current.color ?? '#000000'}
        onCommit={(value) => typeof value === 'string' && onChange({ ...current, color: value })}
      />
      <SliderNumberField
        label="Intensidad del sombreado"
        value={current.intensity ?? 0.5}
        min={0}
        max={1}
        step={0.05}
        onChange={(value) => onChange({ ...current, intensity: Number(value ?? 0.5) })}
      />
    </>
  );
}

// ── Row ──────────────────────────────────────────────────────────────────────

function RowForm({ sectionId, rowId }: { sectionId: string; rowId: string }) {
  const { state, dispatch } = useBuilder();
  const update = useUpdate('Fila');
  const section = findSection(state.spec, sectionId);
  const row = section?.rows.find((item) => item.id === rowId);

  if (!section || !row) return null;

  const patch = (mutate: (target: RowDraft) => void): void => {
    update((draft) => {
      const target = findSection(draft, sectionId)?.rows.find((item) => item.id === rowId);
      if (target) mutate(target);
    });
  };

  const moveColumn = (index: number, delta: number): void => {
    patch((target) => moveItem(target.columns, index, delta));
  };

  return (
    <>
      <PanelSection title="Fila">
        <div className={s.twoCols}>
          <SliderNumberField
            label="Separación entre columnas"
            value={row.gapPx}
            min={0}
            max={80}
            unit=" px"
            hint="Vacío = usa el espaciado global."
            onChange={(v) => patch((target) => void (target.gapPx = v as number | undefined))}
          />
          <SelectField
            label="Apilar en pantallas"
            value={row.stackBelow}
            options={[
              { value: 'never', label: 'Nunca (siempre en fila)' },
              { value: 'tablet', label: 'Tablet y móvil' },
              { value: 'mobile', label: 'Solo móvil' },
            ]}
            onChange={(value) =>
              patch((target) => void (target.stackBelow = value as RowDraft['stackBelow']))
            }
          />
        </div>

        <div className={s.rowList}>
          {row.columns.map((column, index) => (
            <div key={column.id} className={s.rowListItem}>
              <button
                type="button"
                className={s.rowListItemName}
                onClick={() =>
                  dispatch({
                    type: 'select',
                    selection: { kind: 'column', sectionId, id: column.id },
                  })
                }
              >
                Columna {index + 1} · ancho {column.span}/12
              </button>
              <button
                type="button"
                className={s.treeMini}
                title="Subir columna"
                onClick={() => moveColumn(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className={s.treeMini}
                title="Bajar columna"
                onClick={() => moveColumn(index, 1)}
              >
                ↓
              </button>
            </div>
          ))}
        </div>

        <ButtonRow>
          <button
            type="button"
            className={s.ghostButton}
            onClick={() =>
              patch((target) => {
                target.columns.push({
                  id: newId('columna'),
                  span: 12,
                  hideOn: [],
                  verticalAlign: 'start',
                  contentAlign: 'stretch',
                  components: [createDefaultComponent('text')],
                });
              })
            }
          >
            + Añadir columna
          </button>
          <DangerButton
            onClick={() =>
              update((draft) => {
                const target = findSection(draft, sectionId);
                if (target) target.rows = target.rows.filter((item) => item.id !== rowId);
              })
            }
          >
            Eliminar fila
          </DangerButton>
        </ButtonRow>
      </PanelSection>
    </>
  );
}

// ── Column ───────────────────────────────────────────────────────────────────

function ColumnForm({ sectionId, columnId }: { sectionId: string; columnId: string }) {
  const { state, dispatch } = useBuilder();
  const update = useUpdate('Columna');
  const section = findSection(state.spec, sectionId);
  const row = section?.rows.find((item) => item.columns.some((c) => c.id === columnId));
  const column = row?.columns.find((item) => item.id === columnId);

  if (!section || !row || !column) return null;

  const patch = (mutate: (target: ColumnDraft) => void): void => {
    update((draft) => {
      const target = findSection(draft, sectionId)
        ?.rows.flatMap((item) => item.columns)
        .find((item) => item.id === columnId);
      if (target) mutate(target);
    });
  };

  const addComponent = (type: Parameters<typeof createDefaultComponent>[0]): void => {
    const component = createDefaultComponent(type);
    patch((target) => target.components.push(component));
    dispatch({
      type: 'select',
      selection: { kind: 'component', sectionId, id: component.id },
    });
  };

  const toggleHideOn = (breakpoint: 'tablet' | 'mobile'): void => {
    patch((target) => {
      target.hideOn = target.hideOn.includes(breakpoint)
        ? target.hideOn.filter((item) => item !== breakpoint)
        : [...target.hideOn, breakpoint];
    });
  };

  return (
    <>
      <PanelSection title="Columna">
        <SliderNumberField
          label="Ancho de la columna"
          value={column.span}
          min={1}
          max={12}
          hint="12 = ancho completo · 6 = mitad · 4 = un tercio."
          onChange={(v) => patch((target) => void (target.span = Number(v ?? 12)))}
        />
        <SelectField
          label="Alineación del contenido horizontal"
          hint="«Centro» deja el contenido en el centro de la columna: si la columna ocupa poco ancho, el contenido se queda en el centro de esa columna, no de la página."
          hintStrong
          value={column.contentAlign}
          options={[
            { value: 'stretch', label: 'Estirado (rellena la columna)' },
            { value: 'start', label: 'Izquierda' },
            { value: 'center', label: 'Centro de la columna' },
            { value: 'end', label: 'Derecha' },
          ]}
          onChange={(value) =>
            patch(
              (target) =>
                void (target.contentAlign = (value ?? 'stretch') as ColumnDraft['contentAlign']),
            )
          }
        />
        <SelectField
          label="Alineación vertical"
          value={column.verticalAlign}
          options={[
            { value: 'start', label: 'Arriba' },
            { value: 'center', label: 'Centro' },
            { value: 'end', label: 'Abajo' },
          ]}
          onChange={(value) =>
            patch((target) => void (target.verticalAlign = value as ColumnDraft['verticalAlign']))
          }
        />
        <CheckboxField
          label="Ocultar en tablet"
          checked={column.hideOn.includes('tablet')}
          onChange={() => toggleHideOn('tablet')}
        />
        <CheckboxField
          label="Ocultar en móvil"
          checked={column.hideOn.includes('mobile')}
          onChange={() => toggleHideOn('mobile')}
        />
        <ButtonRow>
          <DangerButton
            onClick={() => {
              if (row.columns.length <= 1) {
                window.alert(
                  'No se puede eliminar: la fila necesita al menos una columna. Puedes cambiar su ancho o su contenido en su lugar.',
                );
                return;
              }
              update((draft) => {
                const target = findSection(draft, sectionId)?.rows.find(
                  (item) => item.id === row.id,
                );
                if (target) target.columns = target.columns.filter((item) => item.id !== columnId);
              });
            }}
          >
            Eliminar columna
          </DangerButton>
        </ButtonRow>
      </PanelSection>

      <PanelSection title={`Componentes (${column.components.length})`}>
        <div className={s.chipGrid}>
          {Object.entries(COMPONENT_TYPE_LABELS).map(([type, label]) => (
            <button
              key={type}
              type="button"
              className={s.chip}
              onClick={() => addComponent(type as Parameters<typeof createDefaultComponent>[0])}
            >
              + {label}
            </button>
          ))}
        </div>
      </PanelSection>
    </>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

function ComponentForm({ sectionId, componentId }: { sectionId: string; componentId: string }) {
  const { state, dispatch } = useBuilder();
  const update = useUpdate('Componente');

  const column = findSection(state.spec, sectionId)
    ?.rows.flatMap((item) => item.columns)
    .find((item) => item.components.some((component) => component.id === componentId));
  const component = column?.components.find((item) => item.id === componentId);

  if (!column || !component) return null;

  const replace = (next: unknown): void => {
    update((draft) => {
      const target = findSection(draft, sectionId)
        ?.rows.flatMap((item) => item.columns)
        .find((item) => item.id === column.id);
      if (!target) return;
      const index = target.components.findIndex((item) => item.id === componentId);
      const current = target.components[index];
      if (index < 0 || !current) return;
      target.components[index] = mergeDeep(current, next);
    });
  };

  return (
    <>
      <PanelSection title={`${COMPONENT_TYPE_LABELS[component.type] ?? component.type}`}>
        <ButtonRow>
          <DangerButton
            onClick={() => {
              if (column.components.length <= 1) {
                window.alert(
                  'No se puede eliminar: la columna necesita al menos un componente. Cambia el componente por el que quieras, o elimina la columna o la sección entera.',
                );
                return;
              }
              update((draft) => {
                const target = findSection(draft, sectionId)
                  ?.rows.flatMap((item) => item.columns)
                  .find((item) => item.id === column.id);
                if (target) {
                  target.components = target.components.filter((item) => item.id !== componentId);
                }
              });
              dispatch({ type: 'select', selection: { kind: 'column', sectionId, id: column.id } });
            }}
          >
            Eliminar componente
          </DangerButton>
        </ButtonRow>
      </PanelSection>

      <FieldsEditor componentType={component.type} value={component} onChange={replace} />

      {ANIMATABLE_TYPES.has(component.type) && (
        <AnimationPicker
          value={'animation' in component ? component.animation : undefined}
          onChange={(next) => replace({ animation: normalizeAnimation(next) })}
        />
      )}
    </>
  );
}
