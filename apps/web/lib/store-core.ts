import { applyTranslations, syncViewIntoSource } from '@designed/components';
import { parseDesignSpec } from '@designed/schema';
import type { DesignSpec } from '@designed/schema';

/**
 * Builder state core: spec + undo/redo history + selection, as a pure
 * reducer (no JSX — importable from tests and from the React provider).
 *
 * Every mutation goes through `update`, which clones the spec, runs the
 * mutation and RE-VALIDATES with parseDesignSpec — a bug in the UI can never
 * corrupt the stored design (invalid mutations are rejected silently).
 *
 * i18n: the state keeps TWO views of the design:
 *   - `source` is the truth: base-language content + `translations` table.
 *   - `spec` is the VIEW for `meta.lang` (what forms and the preview show).
 * When the user edits in a non-base language, `update` runs the mutation on
 * the view and `syncViewIntoSource` writes texts into the translation table
 * while structure/colors/links stay shared in the source.
 */

export type Selection =
  | { kind: 'global' }
  | { kind: 'page'; id: string }
  | { kind: 'header' }
  | { kind: 'footer' }
  | { kind: 'section'; id: string }
  | { kind: 'row'; sectionId: string; id: string }
  | { kind: 'column'; sectionId: string; id: string }
  | { kind: 'component'; sectionId: string; id: string };

/** One snapshot of the history with the human label of what produced it. */
export interface HistoryEntry {
  /** Source spec (base + translations) of that moment. */
  source: DesignSpec;
  /** e.g. 'Añadir sección', 'Sección' — shown in the history panel. */
  label: string;
  /** Epoch ms when the entry was created. */
  at: number;
}

export interface BuilderState {
  /** Truth: base content + per-language translation table. */
  source: DesignSpec;
  /** View for `source.meta.lang` (texts already translated). */
  spec: DesignSpec;
  /** Label (and timestamp) of the action that produced the current spec. */
  label: string;
  labelAt: number;
  past: HistoryEntry[];
  future: HistoryEntry[];
  selection: Selection;
  /** Page being edited (null = home, the spec root). */
  activePageId: string | null;
  /** Bumped to replay entrance animations in the preview. */
  previewKey: number;
}

export type BuilderAction =
  | { type: 'load'; spec: DesignSpec }
  | { type: 'update'; mutate: (draft: DesignSpec) => void; label?: string }
  | { type: 'undo' }
  | { type: 'redo' }
  /** Jump to a history index (0 = oldest, past.length = current state). */
  | { type: 'jump'; index: number }
  | { type: 'select'; selection: Selection }
  | { type: 'page'; pageId: string | null }
  | { type: 'replay' };

const HISTORY_LIMIT = 60;

export function createInitialState(spec: DesignSpec): BuilderState {
  return {
    source: spec,
    spec: applyTranslations(spec),
    label: 'Estado inicial',
    labelAt: Date.now(),
    past: [],
    future: [],
    selection: { kind: 'global' },
    activePageId: null,
    previewKey: 0,
  };
}

/**
 * After a spec change (update/undo/redo/load) the active page may have been
 * deleted: fall back to the home page instead of pointing at a ghost.
 */
function withClampedPage(state: BuilderState): BuilderState {
  if (state.activePageId && !state.spec.pages.some((page) => page.id === state.activePageId)) {
    return { ...state, activePageId: null };
  }
  return state;
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case 'load':
      return createInitialState(action.spec);

    case 'update': {
      // Se edita la VISTA (idioma actual) y se vuelca sobre el origen:
      // textos → traducciones (o al base si es el idioma original),
      // estructura/colores/enlaces → origen compartido.
      const source = structuredClone(state.source);
      const view = applyTranslations(source);
      action.mutate(view);
      syncViewIntoSource(source, view, state.spec.meta.lang, source.meta.baseLang);
      const parsed = parseDesignSpec(source);
      // Reject invalid mutations instead of corrupting the design.
      if (!parsed.success) return state;
      return withClampedPage({
        ...state,
        source: parsed.data,
        spec: applyTranslations(parsed.data),
        label: action.label ?? 'Cambio',
        labelAt: Date.now(),
        past: [
          ...state.past.slice(-(HISTORY_LIMIT - 1)),
          { source: state.source, label: state.label, at: state.labelAt },
        ],
        future: [],
      });
    }

    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return withClampedPage({
        ...state,
        source: previous.source,
        spec: applyTranslations(previous.source),
        label: previous.label,
        labelAt: previous.at,
        past: state.past.slice(0, -1),
        future: [
          { source: state.source, label: state.label, at: state.labelAt },
          ...state.future,
        ].slice(0, HISTORY_LIMIT),
      });
    }

    case 'redo': {
      const next = state.future[0];
      if (!next) return state;
      return withClampedPage({
        ...state,
        source: next.source,
        spec: applyTranslations(next.source),
        label: next.label,
        labelAt: next.at,
        past: [
          ...state.past.slice(-(HISTORY_LIMIT - 1)),
          { source: state.source, label: state.label, at: state.labelAt },
        ],
        future: state.future.slice(1),
      });
    }

    case 'jump': {
      // Clicking an entry of the history panel walks undo/redo until the
      // timeline pointer lands on that index (0 = oldest, past.length =
      // current state, beyond that = the redo branch).
      const total = state.past.length + 1 + state.future.length;
      const target = Math.max(0, Math.min(action.index, total - 1));
      let next = state;
      while (next.past.length > target) {
        const stepped = builderReducer(next, { type: 'undo' });
        if (stepped === next) break;
        next = stepped;
      }
      while (next.past.length < target) {
        const stepped = builderReducer(next, { type: 'redo' });
        if (stepped === next) break;
        next = stepped;
      }
      return next;
    }

    case 'select':
      return { ...state, selection: action.selection };

    case 'page':
      // Switching pages resets the selection: the previous selection lives
      // on another page and its form would render nothing.
      return {
        ...state,
        activePageId: action.pageId,
        selection: action.pageId ? { kind: 'page', id: action.pageId } : { kind: 'global' },
      };

    case 'replay':
      return { ...state, previewKey: state.previewKey + 1 };

    default:
      return state;
  }
}
