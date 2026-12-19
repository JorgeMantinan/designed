'use client';

import { collectTranslatable, setNodeText } from '@designed/components';
import type { ComponentSpec, DesignSpec } from '@designed/schema';
import { useMemo, useState } from 'react';

import { useBuilder } from '../lib/store';
import type { Selection } from '../lib/store';

import s from './builder.module.scss';

/** Nombre en español de cada campo traducible. */
const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  description: 'Descripción',
  text: 'Texto',
  label: 'Etiqueta',
  title: 'Título',
  quote: 'Cita',
  author: 'Autor',
  role: 'Cargo',
  planName: 'Plan',
  price: 'Precio',
  currency: 'Moneda',
  period: 'Periodo',
  question: 'Pregunta',
  answer: 'Respuesta',
  value: 'Valor',
  suffix: 'Sufijo',
  badge: 'Insignia',
  alt: 'Texto alternativo',
  features: 'Ventaja',
  buttonText: 'Texto del botón',
  namePlaceholder: 'Campo «nombre»',
  emailPlaceholder: 'Campo «email»',
  messagePlaceholder: 'Campo «mensaje»',
  successMessage: 'Mensaje de éxito',
  expiredText: 'Mensaje de expiración',
  brandText: 'Texto de marca',
  copyright: 'Copyright',
};

/** Nombre en español de cada tipo de componente. */
const TYPE_LABELS: Record<string, string> = {
  heading: 'Título',
  text: 'Texto',
  buttonGroup: 'Botones',
  badge: 'Insignia',
  image: 'Imagen',
  featureCard: 'Tarjeta',
  pricingCard: 'Precio',
  testimonialCard: 'Testimonio',
  stat: 'Cifra',
  featureList: 'Lista',
  faqList: 'Preguntas frecuentes',
  logoCloud: 'Logos',
  carousel: 'Carrusel',
  divider: 'Separador',
  spacer: 'Espaciador',
  contactForm: 'Formulario',
  countdown: 'Cuenta atrás',
  progressBar: 'Progreso',
  callout: 'Aviso',
  rating: 'Valoración',
  figure: 'Imagen con pie',
  productCard: 'Producto',
  teamMemberCard: 'Equipo',
  blogPostCard: 'Artículo',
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
};

function allSections(spec: DesignSpec): DesignSpec['sections'] {
  return [...spec.sections, ...spec.pages.flatMap((page) => page.sections)];
}

/** Columnas del pie en todas sus filas (el formato vigente agrupa en `rows`). */
function footerColumns(spec: DesignSpec): DesignSpec['footer']['rows'][number]['columns'] {
  return spec.footer.rows.flatMap((row) => row.columns);
}

/** Etiqueta legible del nodo dueño de un texto. */
function ownerLabel(spec: DesignSpec, owner: string): string {
  if (owner === 'meta') return 'Datos del sitio';
  if (owner === 'header') return 'Menú superior';
  if (owner === 'footer') return 'Pie de página';

  const page = spec.pages.find((item) => item.id === owner);
  if (page) return `Página · ${page.name}`;

  for (const item of spec.header.items) {
    if (item.id === owner || item.children.some((child) => child.id === owner)) {
      return `Menú · ${item.label}`;
    }
  }

  const column = footerColumns(spec).find((item) => item.id === owner);
  if (column) return `Pie · ${column.title}`;

  for (const section of allSections(spec)) {
    if (section.id === owner) return `Sección · ${section.id}`;
    for (const row of section.rows) {
      for (const column of row.columns) {
        const component = column.components.find((item) => item.id === owner);
        if (component) {
          return `${TYPE_LABELS[(component as ComponentSpec).type] ?? component.type} · ${component.id}`;
        }
      }
    }
  }
  return owner;
}

/** Selección del árbol/panel que corresponde al nodo dueño (null si no aplica). */
function selectionForOwner(spec: DesignSpec, owner: string): Selection | null {
  if (owner === 'meta') return { kind: 'global' };
  if (owner === 'header') return { kind: 'header' };
  if (owner === 'footer') return { kind: 'footer' };
  if (spec.pages.some((page) => page.id === owner)) return { kind: 'page', id: owner };
  if (
    spec.header.items.some(
      (item) => item.id === owner || item.children.some((child) => child.id === owner),
    )
  ) {
    return { kind: 'header' };
  }
  if (footerColumns(spec).some((column) => column.id === owner)) return { kind: 'footer' };

  for (const sections of [spec.sections, ...spec.pages.map((page) => page.sections)]) {
    for (const section of sections) {
      if (section.id === owner) return { kind: 'section', id: owner };
      for (const row of section.rows) {
        if (row.id === owner) return { kind: 'row', sectionId: section.id, id: row.id };
        for (const column of row.columns) {
          if (column.id === owner) return { kind: 'column', sectionId: section.id, id: column.id };
          if (column.components.some((component) => component.id === owner)) {
            return { kind: 'component', sectionId: section.id, id: owner };
          }
        }
      }
    }
  }
  return null;
}

/**
 * Panel "Traducir": listado de TODOS los campos de texto con su estado
 * (pendiente = muestra el original / traducido) y salto al editor del nodo.
 * Acompaña al flujo de i18n: es la traducción asistida sin IA — el panel te
 * dice qué falta y dónde escribirlo.
 */
export function TranslationsPanel() {
  const { state, dispatch } = useBuilder();
  const spec = state.source;
  const lang = state.spec.meta.lang;
  const baseLang = spec.meta.baseLang;
  const [aiState, setAiState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [aiMessage, setAiMessage] = useState('');

  // Memoizados y ANTES del return temprano (las hooks deben ejecutarse en el
  // mismo orden siempre): el panel no re-recorre el spec por cada clic del
  // builder (solo depende del origen, no de la selección).
  const entries = useMemo(() => collectTranslatable(spec), [spec]);
  const rows = useMemo(
    () =>
      entries.map((entry) => ({
        ...entry,
        label: `${ownerLabel(spec, entry.owner)} · ${FIELD_LABELS[entry.field] ?? entry.field}`,
        done: entry.base !== entry.current,
      })),
    [entries, spec],
  );

  if (lang === baseLang) {
    return (
      <p className={s.hint}>
        Estás en el idioma original (<strong>{baseLang}</strong>). Cambia el{' '}
        <strong>Idioma del sitio</strong> a English (pestaña Diseño) y vuelve aquí para traducir el
        contenido campo a campo.
      </p>
    );
  }

  // Memoizados: el panel no debe re-recorrer todo el spec en cada clic del
  // builder (la selección cambia a menudo y esto solo depende del origen).
  const translated = rows.filter((row) => row.done).length;
  const pending = rows.filter((row) => !row.done);

  /**
   * Traducción con IA de todos los pendientes: el endpoint (con la clave del
   * servidor) devuelve el mapa {clave: traducción} y aquí se escriben en la
   * VISTA — el reducer del store las sync a la tabla de traducciones.
   */
  const translateWithAI = async (): Promise<void> => {
    if (pending.length === 0) return;
    setAiState('loading');
    setAiMessage('');
    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: baseLang,
          target: lang,
          texts: pending.map((entry) => ({
            key: `${entry.owner}:${entry.path}`,
            text: entry.base,
          })),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        translations?: Record<string, string>;
        errors?: string[];
      };
      if (!response.ok || !data.translations) {
        setAiState('error');
        setAiMessage(data.errors?.[0] ?? `Error HTTP ${response.status}`);
        return;
      }

      const translations = data.translations;
      dispatch({
        type: 'update',
        label: 'Traducir con IA',
        mutate: (draft) => {
          for (const entry of pending) {
            const value = translations[`${entry.owner}:${entry.path}`];
            if (value) setNodeText(draft, entry.owner, entry.path, value);
          }
        },
      });
      setAiState('done');
    } catch {
      setAiState('error');
      setAiMessage('Sin respuesta del servidor. Inténtalo de nuevo.');
    }
  };

  const goTo = (owner: string): void => {
    const selection = selectionForOwner(spec, owner);
    if (!selection) return;
    if (selection.kind === 'page') dispatch({ type: 'page', pageId: selection.id });
    else dispatch({ type: 'select', selection });
  };

  return (
    <div className={s.cssPanel}>
      <p className={s.hint}>
        <strong>
          {translated} de {entries.length}
        </strong>{' '}
        textos traducidos en {lang.toUpperCase()}. Haz clic en un campo para abrir su editor y
        escribir la traducción (el original queda a la vista).
      </p>

      {pending.length > 0 && (
        <div className={s.historyActions}>
          <button
            type="button"
            className={s.tab}
            disabled={aiState === 'loading'}
            onClick={() => void translateWithAI()}
          >
            {aiState === 'loading'
              ? 'Traduciendo…'
              : `✨ Traducir ${pending.length} pendientes con IA`}
          </button>
        </div>
      )}
      {aiState !== 'idle' && aiState !== 'loading' && (
        <p className={aiState === 'error' ? s.aiError : s.hint}>
          {aiState === 'done'
            ? '✓ Traducción aplicada. Revisa el resultado campo a campo antes de publicar.'
            : aiMessage}
        </p>
      )}

      {rows.length === 0 ? (
        <p className={s.hint}>Este diseño no tiene campos de texto.</p>
      ) : (
        <ul className={s.historyList}>
          {rows.map((entry) => {
            const done = entry.done;
            return (
              <li key={`${entry.owner}:${entry.path}`}>
                <button
                  type="button"
                  className={done ? s.historyCurrent : s.historyItem}
                  onClick={() => goTo(entry.owner)}
                >
                  <span className={s.historyLabel}>{entry.label}</span>
                  <span className={done ? s.chipDone : s.chipPending}>
                    {done ? '✓ traducido' : 'pendiente'}
                  </span>
                </button>
                <p className={s.transPreview}>
                  {entry.base}
                  {done ? ` → ${entry.current}` : ' → escribe la traducción'}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
