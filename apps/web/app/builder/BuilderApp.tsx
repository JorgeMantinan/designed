'use client';

import type { Palette } from '@designed/palettes';
import type { DesignSpec } from '@designed/schema';
import { LIGHTING_STYLES, parseDesignSpec, VISUAL_STYLES } from '@designed/schema';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { LayersTree } from '../../components/LayersTree';
import { Preview } from '../../components/Preview';
import { PropertiesPanel } from '../../components/PropertiesPanel';
import { TemplateGallery } from '../../components/TemplateGallery';
import { TopBar } from '../../components/TopBar';
import s from '../../components/builder.module.scss';
import {
  clearSaved,
  getSavedRaw,
  getSavedServerRaw,
  parseSaved,
  subscribeSaved,
  writeSaved,
} from '../../lib/savedDesign';
import { BuilderProvider, useBuilder } from '../../lib/store';
import { buildSiteType, SITE_TYPES } from '../../lib/site-types';
import { buildBlankDesign, buildTemplate } from '../../lib/templates';

/**
 * Aplica el preset de estilo visual elegido en la galería al diseño recién
 * creado (defensa en profundidad: solo valores del catálogo).
 */
function withStyle(spec: DesignSpec, style: string): DesignSpec {
  if (VISUAL_STYLES.includes(style as (typeof VISUAL_STYLES)[number])) {
    spec.theme.style = style as DesignSpec['theme']['style'];
  }
  return spec;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Ascii-safe slug shared by the JSON and ZIP downloads. */
function downloadSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mi-web'
  );
}

function downloadJson(spec: DesignSpec): void {
  const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${downloadSlug(spec.meta.name)}.json`);
}

/** Runs inside the provider: autosave, keyboard shortcuts, import/export. */
function EditorShell({ onGallery }: { onGallery: () => void }) {
  const { state, dispatch } = useBuilder();

  // Autosave (debounced) through the external store: se guarda el ORIGEN
  // (contenido base + traducciones), no la vista traducida.
  useEffect(() => {
    const timer = window.setTimeout(() => writeSaved(state.source), 300);
    return () => window.clearTimeout(timer);
  }, [state.source]);

  // Undo / redo / replay shortcuts.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
      } else if (event.key === 'Escape') {
        dispatch({ type: 'select', selection: { kind: 'global' } });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  const handleImport = useCallback(
    async (file: File) => {
      try {
        const raw = JSON.parse(await file.text());
        const result = parseDesignSpec(raw);
        if (!result.success) {
          window.alert(
            `El archivo no es un diseño válido:\n${result.errors.slice(0, 6).join('\n')}`,
          );
          return;
        }
        dispatch({ type: 'load', spec: result.data });
      } catch {
        window.alert('No se pudo leer el archivo JSON.');
      }
    },
    [dispatch],
  );

  const handleExportJson = useCallback(() => downloadJson(state.source), [state.source]);

  const handleExportZip = useCallback(
    async (mode: 'full' | 'static' | 'plain' | 'astro' | 'angular' = 'full') => {
      try {
        const query =
          mode === 'static'
            ? '?static=1'
            : mode === 'plain'
              ? '?plain=1'
              : mode === 'astro'
                ? '?astro=1'
                : mode === 'angular'
                  ? '?angular=1'
                  : '';
        const response = await fetch(`/api/export${query}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state.source),
        });

        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { errors?: string[] } | null;
          const detail = data?.errors?.slice(0, 5).join('\n') ?? `HTTP ${response.status}`;
          window.alert(`No se pudo generar el ZIP:\n${detail}`);
          return;
        }

        const blob = await response.blob();
        const suffix =
          mode === 'static'
            ? '-estatico'
            : mode === 'plain'
              ? '-plano'
              : mode === 'astro'
                ? '-astro'
                : mode === 'angular'
                  ? '-angular'
                  : '';
        downloadBlob(blob, `${downloadSlug(state.source.meta.name)}${suffix}.zip`);
      } catch {
        window.alert('Error de red al generar el ZIP. Inténtalo de nuevo.');
      }
    },
    [state.source],
  );

  return (
    <div className={s.builder}>
      <TopBar
        onGallery={onGallery}
        onImport={handleImport}
        onExportJson={handleExportJson}
        onExportZip={handleExportZip}
      />
      <div className={s.body}>
        <aside className={s.leftPanel}>
          <LayersTree />
        </aside>
        <main className={s.center}>
          <Preview />
        </main>
        <aside className={s.rightPanel}>
          <PropertiesPanel />
        </aside>
      </div>
    </div>
  );
}

/** Resuelve el starter pedido en la URL (/builder?start=…), si es válido. */
function resolveStarter(starterId: string | null | undefined): DesignSpec | null {
  if (!starterId || !SITE_TYPES.some((site) => site.id === starterId)) return null;
  try {
    return buildSiteType(starterId);
  } catch {
    // Starter inválido: se ignora y se muestra la galería normal.
    return null;
  }
}

/** Root of /builder: gallery first, editor once a design is chosen. */
export function BuilderApp({ starterId }: { starterId?: string | null } = {}) {
  const savedRaw = useSyncExternalStore(subscribeSaved, getSavedRaw, getSavedServerRaw);
  const saved = useMemo(() => parseSaved(savedRaw), [savedRaw]);
  // Estado inicial: el starter de la URL (?start=ecommerce) arranca el editor
  // directamente con un diseño multi-página montado.
  const [initialStarter] = useState<DesignSpec | null>(() => resolveStarter(starterId));
  const [spec, setSpec] = useState<DesignSpec | null>(initialStarter);
  const [editing, setEditing] = useState(initialStarter !== null);

  const start = (next: DesignSpec): void => {
    setSpec(next);
    setEditing(true);
  };

  const handlePick = (
    templateId: string,
    palette: Palette,
    style: string,
    lighting = 'none',
  ): void => {
    const next = withStyle(buildTemplate(templateId, palette), style);
    if (LIGHTING_STYLES.includes(lighting as (typeof LIGHTING_STYLES)[number])) {
      next.theme.lighting = lighting as DesignSpec['theme']['lighting'];
    }
    start(next);
  };

  const handleBlank = (palette: Palette, style: string): void => {
    start(withStyle(buildBlankDesign(palette), style));
  };

  const handleResume = (): void => {
    if (saved) start(saved);
  };

  /**
   * Marketplace sin backend: instala una plantilla compartida desde un
   * enlace raw de GitHub (la API la descarga, valida y la devuelve).
   */
  const handleInstallUrl = async (url: string): Promise<string | null> => {
    try {
      const response = await fetch('/api/install', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const payload = (await response.json()) as { spec?: unknown; errors?: string[] };
      if (!response.ok) {
        return payload.errors?.join('\n') || `HTTP ${response.status}`;
      }
      // Re-validación en cliente (defensa en profundidad antes de cargar).
      const result = parseDesignSpec(payload.spec);
      if (!result.success) return result.errors.slice(0, 6).join('\n');
      start(result.data);
      return null;
    } catch {
      return 'No se pudo conectar con el servidor para instalar la plantilla.';
    }
  };

  const handleGalleryBack = (): void => {
    setEditing(false);
  };

  if (editing && spec) {
    return (
      <BuilderProvider initialSpec={spec}>
        <EditorShell onGallery={handleGalleryBack} />
      </BuilderProvider>
    );
  }

  return (
    <TemplateGallery
      savedDesignName={saved?.meta.name}
      onPick={handlePick}
      onBlank={handleBlank}
      onResume={saved ? handleResume : undefined}
      onDiscardSaved={saved ? clearSaved : undefined}
      onInstallUrl={handleInstallUrl}
    />
  );
}
