'use client';

import { collectTranslatable } from '@designed/components';
import type { TranslatableEntry } from '@designed/components';
import type { ComponentSpec, DesignSpec } from '@designed/schema';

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
};

function allSections(spec: DesignSpec): DesignSpec['sections'] {
  return [...spec.sections, ...spec.pages.flatMap((page) => page.sections)];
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

  const column = spec.footer.columns.find((item) => item.id === owner);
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
  if (spec.footer.columns.some((column) => column.id === owner)) return { kind: 'footer' };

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

  if (lang === baseLang) {
    return (
      <p className={s.hint}>
        Estás en el idioma original (<strong>{baseLang}</strong>). Cambia el{' '}
        <strong>Idioma del sitio</strong> a English (pestaña Diseño) y vuelve aquí para traducir el
        contenido campo a campo.
      </p>
    );
  }

  const entries: TranslatableEntry[] = collectTranslatable(spec);
  const translated = entries.filter((entry) => entry.base !== entry.current).length;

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

      {entries.length === 0 ? (
        <p className={s.hint}>Este diseño no tiene campos de texto.</p>
      ) : (
        <ul className={s.historyList}>
          {entries.map((entry) => {
            const done = entry.base !== entry.current;
            return (
              <li key={`${entry.owner}:${entry.path}`}>
                <button
                  type="button"
                  className={done ? s.historyCurrent : s.historyItem}
                  onClick={() => goTo(entry.owner)}
                >
                  <span className={s.historyLabel}>
                    {ownerLabel(spec, entry.owner)} · {FIELD_LABELS[entry.field] ?? entry.field}
                  </span>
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
