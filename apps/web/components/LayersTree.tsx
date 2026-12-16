'use client';

import { useState } from 'react';
import type { DragEvent, ReactNode } from 'react';

import { cx } from '@designed/components';
import type { ComponentSpec } from '@designed/schema';
import { sectionSchema } from '@designed/schema';

import { reassignIds } from '../lib/fields';
import { activeSections, sectionsOwner, uniquePagePath } from '../lib/pages';
import { PAGE_PRESETS, createPageFromPreset } from '../lib/page-presets';
import { useBuilder } from '../lib/store';
import type { Selection } from '../lib/store';
import { SECTION_PRESETS, createSectionFromPreset } from '../lib/section-presets';

import s from './builder.module.scss';

function componentLabel(component: ComponentSpec): string {
  switch (component.type) {
    case 'heading':
      return component.text;
    case 'text':
      return component.text.slice(0, 32);
    case 'buttonGroup':
      return component.buttons.map((button) => button.label).join(' · ');
    case 'badge':
      return component.label;
    case 'featureCard':
      return component.title;
    case 'pricingCard':
      return component.planName;
    case 'testimonialCard':
      return component.author;
    case 'stat':
      return `${component.value} ${component.label}`;
    case 'faqList':
      return `${component.items.length} preguntas`;
    case 'logoCloud':
      return `${component.logos.length} logos`;
    case 'carousel':
      return `${component.slides.length} diapositivas`;
    case 'featureList':
      return `${component.items.length} elementos`;
    case 'contactForm':
      return component.buttonText;
    case 'countdown':
      return component.target;
    default:
      return component.type;
  }
}

const TYPE_LABELS: Record<string, string> = {
  heading: 'Título',
  text: 'Texto',
  buttonGroup: 'Botones',
  badge: 'Etiqueta',
  image: 'Imagen',
  featureCard: 'Tarjeta',
  pricingCard: 'Precio',
  testimonialCard: 'Testimonio',
  stat: 'Cifra',
  featureList: 'Lista',
  faqList: 'FAQ',
  logoCloud: 'Logos',
  carousel: 'Carrusel',
  divider: 'Separador',
  spacer: 'Espaciador',
  contactForm: 'Formulario',
  countdown: 'Cuenta atrás',
};

function isSelected(selection: Selection, target: Selection): boolean {
  return JSON.stringify(selection) === JSON.stringify(target);
}

/**
 * Left panel: the whole design as a tree (header → sections → rows →
 * columns → components) with selection, reorder, delete and add actions.
 */
export function LayersTree() {
  const { state, dispatch } = useBuilder();
  const { spec, selection } = state;
  const sections = activeSections(spec, state.activePageId);

  const select = (target: Selection): void => dispatch({ type: 'select', selection: target });

  /** Mutates the section list of the ACTIVE page (home = spec root). */
  const mutateSections = (mutate: (list: typeof sections) => void, label = 'Secciones'): void => {
    dispatch({
      type: 'update',
      label,
      mutate: (draft) => mutate(activeSections(draft, state.activePageId)),
    });
  };

  const rowButton = (
    label: string,
    onClick: () => void,
    danger = false,
    ariaLabel?: string,
  ): ReactNode => (
    <button
      type="button"
      className={danger ? s.treeMiniDanger : s.treeMini}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={ariaLabel ?? label}
      aria-label={ariaLabel}
    >
      {label}
    </button>
  );

  const moveSection = (index: number, delta: number): void => {
    mutateSections((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return;
      const [moved] = list.splice(index, 1);
      if (moved) list.splice(target, 0, moved);
    }, 'Reordenar sección');
  };

  const removeSection = (id: string): void => {
    mutateSections((list) => {
      const index = list.findIndex((section) => section.id === id);
      if (index >= 0) list.splice(index, 1);
    }, 'Eliminar sección');
    if (selection.kind === 'section' && selection.id === id) select({ kind: 'global' });
  };

  /** Copies a section (with fresh ids) right after the original. */
  const duplicateSection = (id: string): void => {
    // Los ids se generan ANTES del dispatch: el reducer de useReducer no corre
    // sincrónicamente, así que nada escrito dentro de mutate es legible fuera.
    const owner = sectionsOwner(spec, id);
    const index = owner?.findIndex((section) => section.id === id) ?? -1;
    const source = owner?.[index];
    if (!source) return;
    const clone = structuredClone(source);
    // Regenera todos los ids: parseDesignSpec exige unicidad global.
    reassignIds(clone);

    dispatch({
      type: 'update',
      label: 'Duplicar sección',
      mutate: (draft) => {
        const list = sectionsOwner(draft, id);
        const target = list?.findIndex((section) => section.id === id) ?? -1;
        if (list && target >= 0) list.splice(target + 1, 0, clone);
      },
    });
    select({ kind: 'section', id: clone.id });
  };

  const [showPresets, setShowPresets] = useState(false);
  const [showPagePresets, setShowPagePresets] = useState(false);

  /** Adds a rich, pre-designed section from the preset catalog. */
  const addSection = (presetId: string): void => {
    const section = createSectionFromPreset(presetId);
    if (!section) return;
    mutateSections((list) => {
      list.push(section as (typeof list)[number]);
    }, 'Añadir sección');
    select({ kind: 'section', id: section.id });
    setShowPresets(false);
  };

  /**
   * Pega en la página activa una sección copiada con el botón "Copiar"
   * (JSON con marcador `dsg-section`). El portapapeles es el canal entre
   * páginas y entre diseños: aquí se REVALIDA con el schema y se regeneran
   * los ids, así que un contenido manipulado no puede romper el spec.
   */
  const pasteSection = async (): Promise<void> => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      window.alert('No se pudo leer el portapapeles (permiso denegado).');
      return;
    }
    // Tope generoso: una sección real pesa muy poco; corta cargas absurdas.
    if (text.length > 500_000) {
      window.alert('El portapapeles es demasiado grande para ser una sección.');
      return;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      window.alert('El portapapeles no contiene una sección copiada desde designed.');
      return;
    }
    if (
      typeof data !== 'object' ||
      data === null ||
      (data as { kind?: unknown }).kind !== 'dsg-section'
    ) {
      window.alert('El portapapeles no contiene una sección copiada desde designed.');
      return;
    }
    const parsed = sectionSchema.safeParse((data as { section?: unknown }).section);
    if (!parsed.success) {
      window.alert('La sección del portapapeles no es válida.');
      return;
    }
    const pasted = parsed.data;
    // Regenera TODOS los ids (incluidos los anidados): parseDesignSpec exige
    // unicidad global y la copia venía de OTRO diseño/página.
    reassignIds(pasted);
    mutateSections((list) => {
      list.push(pasted as (typeof list)[number]);
    }, 'Pegar sección');
    select({ kind: 'section', id: pasted.id });
  };

  /** Adds a complete pre-built page and switches the editor to it. */
  const addPage = (presetId: string): void => {
    const page = createPageFromPreset(
      presetId,
      spec.pages.map((item) => item.path),
    );
    if (!page) return;
    dispatch({
      type: 'update',
      label: 'Añadir página',
      mutate: (draft) => {
        draft.pages.push(page as (typeof draft.pages)[number]);
      },
    });
    dispatch({ type: 'page', pageId: page.id });
    setShowPagePresets(false);
  };

  const movePage = (index: number, delta: number): void => {
    dispatch({
      type: 'update',
      label: 'Mover página',
      mutate: (draft) => {
        const target = index + delta;
        if (target < 0 || target >= draft.pages.length) return;
        const [moved] = draft.pages.splice(index, 1);
        if (moved) draft.pages.splice(target, 0, moved);
      },
    });
  };

  const removePage = (id: string): void => {
    if (!window.confirm('¿Eliminar esta página? Sus secciones se perderán.')) return;
    dispatch({
      type: 'update',
      label: 'Eliminar página',
      mutate: (draft) => {
        draft.pages = draft.pages.filter((page) => page.id !== id);
      },
    });
    // Si era la página activa, volvemos a la portada.
    if (state.activePageId === id) dispatch({ type: 'page', pageId: null });
    else if (selection.kind === 'page' && selection.id === id) select({ kind: 'global' });
  };

  /** Renombra una página desde el árbol (prompt con el nombre actual). */
  const renamePage = (id: string): void => {
    const current = spec.pages.find((page) => page.id === id);
    if (!current) return;
    const answer = window.prompt('Nuevo nombre de la página', current.name);
    if (answer === null) return;
    const name = answer.trim().slice(0, 60);
    if (!name || name === current.name) return;
    dispatch({
      type: 'update',
      label: 'Renombrar página',
      mutate: (draft) => {
        const page = draft.pages.find((item) => item.id === id);
        if (page) page.name = name;
      },
    });
  };

  /** Copia una página con ids nuevos y ruta que no choca (y la activa). */
  const duplicatePage = (id: string): void => {
    // Ids y ruta calculados ANTES del dispatch (el reducer corre al render).
    const index = spec.pages.findIndex((page) => page.id === id);
    const source = spec.pages[index];
    if (!source) return;
    const clone = structuredClone(source);
    // Regenera todos los ids: parseDesignSpec exige unicidad global.
    reassignIds(clone);
    clone.path = uniquePagePath(
      clone.path,
      spec.pages.map((page) => page.path),
    );
    // slice(0,60) en unidades UTF-16: lo mismo que cuenta z.string().max(60).
    clone.name = `${clone.name} (copia)`.slice(0, 60);

    dispatch({
      type: 'update',
      label: 'Duplicar página',
      mutate: (draft) => {
        const target = draft.pages.findIndex((page) => page.id === id);
        if (target >= 0) draft.pages.splice(target + 1, 0, clone);
      },
    });
    dispatch({ type: 'page', pageId: clone.id });
  };

  // ── Drag & drop (progresivo: los botones ↑↓ siguen siendo el camino
  // accesible para reordenar sin ratón) ──────────────────────────────────
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  /** Handlers HTML5 de arrastre para una lista del árbol. */
  const dragProps = (id: string, list: 'sections' | 'pages') => ({
    draggable: true,
    onDragStart: (event: DragEvent<HTMLDivElement>) => {
      event.dataTransfer.setData('text/plain', id);
      event.dataTransfer.effectAllowed = 'move';
      setDraggingId(id);
    },
    onDragEnd: (): void => {
      setDraggingId(null);
      setDragOverId(null);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (dragOverId !== id) setDragOverId(id);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const sourceId = event.dataTransfer.getData('text/plain');
      setDragOverId(null);
      if (!sourceId || sourceId === id) return;

      // Mueve el arrastrado a la posición del objetivo (después de él).
      const apply = (items: Array<{ id: string }>): void => {
        const from = items.findIndex((item) => item.id === sourceId);
        const to = items.findIndex((item) => item.id === id);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = items.splice(from, 1);
        if (moved) items.splice(to, 0, moved);
      };

      if (list === 'sections') mutateSections((sections) => apply(sections), 'Reordenar secciones');
      else
        dispatch({
          type: 'update',
          label: 'Reordenar páginas',
          mutate: (draft) => apply(draft.pages),
        });
    },
  });

  /** Clase del elemento: selección + estados visuales del arrastre. */
  const itemClass = (selected: boolean, id: string): string =>
    cx(
      selected ? s.treeItemActive : s.treeItem,
      draggingId === id && s.treeItemDragging,
      dragOverId === id && s.treeItemDragOver,
    );

  return (
    <nav className={s.tree} aria-label="Estructura del diseño">
      <button
        type="button"
        className={isSelected(selection, { kind: 'global' }) ? s.treeItemActive : s.treeItem}
        onClick={() => select({ kind: 'global' })}
      >
        🎨 Diseño — {spec.meta.name}
      </button>

      <div className={s.treeGroup}>
        <span className={s.treeGroupLabel}>Páginas</span>
        <button
          type="button"
          className={
            state.activePageId === null && selection.kind !== 'page' ? s.treeItemActive : s.treeItem
          }
          onClick={() => dispatch({ type: 'page', pageId: null })}
        >
          🏠 Inicio <span className={s.treeGroupLabel}>/</span>
        </button>
        {spec.pages.map((page, index) => {
          const pageSelected = state.activePageId === page.id;
          const goToPage = (): void => dispatch({ type: 'page', pageId: page.id });
          return (
            <div
              key={page.id}
              className={itemClass(pageSelected, page.id)}
              {...dragProps(page.id, 'pages')}
            >
              {/* Botón real para el label (ver comentario en secciones). */}
              <button
                type="button"
                className={s.treeMain}
                title={`${page.name} — ${page.path}`}
                onClick={goToPage}
              >
                📄 {page.name} <span className={s.treeGroupLabel}>{page.path}</span>
              </button>
              <span className={s.treeMiniRow}>
                {rowButton('✎', () => renamePage(page.id), false, 'Renombrar página')}
                {rowButton('⧉', () => duplicatePage(page.id), false, 'Duplicar página')}
                {rowButton('↑', () => movePage(index, -1), false, 'Mover arriba')}
                {rowButton('↓', () => movePage(index, 1), false, 'Mover abajo')}
                {rowButton('✕', () => removePage(page.id), true, 'Eliminar página')}
              </span>
            </div>
          );
        })}
        <button
          type="button"
          className={s.ghostButton}
          onClick={() => setShowPagePresets((visible) => !visible)}
        >
          {showPagePresets ? '✕ Cerrar' : '+ Añadir página'}
        </button>
        {showPagePresets && (
          <div className={s.chipGrid} role="group" aria-label="Tipos de página">
            {PAGE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={s.chip}
                title={preset.description}
                onClick={() => addPage(preset.id)}
              >
                <span aria-hidden="true">{preset.icon}</span> {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className={isSelected(selection, { kind: 'header' }) ? s.treeItemActive : s.treeItem}
        onClick={() => select({ kind: 'header' })}
      >
        ☰ Menú superior
      </button>

      <div className={s.treeGroup}>
        <span className={s.treeGroupLabel}>
          Secciones
          {state.activePageId !== null
            ? ` · ${spec.pages.find((page) => page.id === state.activePageId)?.name ?? ''}`
            : ''}
        </span>
        {sections.map((section, index) => {
          const sectionSelected = isSelected(selection, { kind: 'section', id: section.id });
          return (
            <div key={section.id} className={s.treeBlock}>
              <div
                className={itemClass(sectionSelected, section.id)}
                {...dragProps(section.id, 'sections')}
              >
                {/* Botón real para el label: los botones mini son hermanos
                    (sin role=button en el contenedor → sin anidamiento
                    interactivo) y el clic cae siempre sobre el texto. */}
                <button
                  type="button"
                  className={s.treeMain}
                  title={section.id}
                  onClick={() => select({ kind: 'section', id: section.id })}
                >
                  Sección {index + 1}
                </button>
                <span className={s.treeMiniRow}>
                  {rowButton('↑', () => moveSection(index, -1), false, 'Mover arriba')}
                  {rowButton('↓', () => moveSection(index, 1), false, 'Mover abajo')}
                  {rowButton('⧉', () => duplicateSection(section.id), false, 'Duplicar sección')}
                  {rowButton('✕', () => removeSection(section.id), true, 'Eliminar sección')}
                </span>
              </div>

              {sectionSelected ||
              (selection.kind === 'row' && selection.sectionId === section.id) ||
              (selection.kind === 'column' && selection.sectionId === section.id) ||
              (selection.kind === 'component' && selection.sectionId === section.id) ? (
                <div className={s.treeChildren}>
                  {section.rows.map((row) => (
                    <div key={row.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        className={
                          isSelected(selection, { kind: 'row', sectionId: section.id, id: row.id })
                            ? s.treeItemActive
                            : s.treeItem
                        }
                        onClick={() => select({ kind: 'row', sectionId: section.id, id: row.id })}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter')
                            select({ kind: 'row', sectionId: section.id, id: row.id });
                        }}
                      >
                        <span>Fila · {row.columns.length} col.</span>
                      </div>

                      {row.columns.map((column) => (
                        <div key={column.id}>
                          <div
                            role="button"
                            tabIndex={0}
                            className={
                              isSelected(selection, {
                                kind: 'column',
                                sectionId: section.id,
                                id: column.id,
                              })
                                ? s.treeItemActive
                                : s.treeItem
                            }
                            onClick={() =>
                              select({ kind: 'column', sectionId: section.id, id: column.id })
                            }
                            onKeyDown={(event) => {
                              if (event.key === 'Enter')
                                select({ kind: 'column', sectionId: section.id, id: column.id });
                            }}
                          >
                            <span>Columna · {column.span}/12</span>
                          </div>

                          <div className={s.treeChildren}>
                            {column.components.map((component) => (
                              <div
                                key={component.id}
                                role="button"
                                tabIndex={0}
                                className={
                                  isSelected(selection, {
                                    kind: 'component',
                                    sectionId: section.id,
                                    id: component.id,
                                  })
                                    ? s.treeItemActive
                                    : s.treeItem
                                }
                                onClick={() =>
                                  select({
                                    kind: 'component',
                                    sectionId: section.id,
                                    id: component.id,
                                  })
                                }
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter')
                                    select({
                                      kind: 'component',
                                      sectionId: section.id,
                                      id: component.id,
                                    });
                                }}
                              >
                                <span>
                                  {TYPE_LABELS[component.type] ?? component.type}:{' '}
                                  {componentLabel(component)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
        <button
          type="button"
          className={s.ghostButton}
          onClick={() => setShowPresets((visible) => !visible)}
        >
          {showPresets ? '✕ Cerrar' : '+ Añadir sección'}
        </button>
        <button
          type="button"
          className={s.ghostButton}
          title="Pegar una sección copiada con el botón «Copiar» (en esta página u otro diseño)"
          onClick={() => void pasteSection()}
        >
          📋 Pegar sección
        </button>
        {showPresets && (
          <div className={s.chipGrid} role="group" aria-label="Tipos de sección">
            {SECTION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={s.chip}
                title={preset.description}
                onClick={() => addSection(preset.id)}
              >
                <span aria-hidden="true">{preset.icon}</span> {preset.label}
              </button>
            ))}
          </div>
        )}{' '}
      </div>

      <button
        type="button"
        className={isSelected(selection, { kind: 'footer' }) ? s.treeItemActive : s.treeItem}
        onClick={() => select({ kind: 'footer' })}
      >
        ▤ Pie de página
      </button>
    </nav>
  );
}
