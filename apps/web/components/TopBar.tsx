'use client';

import { useRef } from 'react';

import { useBuilder } from '../lib/store';

import s from './builder.module.scss';
import { GitHubDesigns } from './GitHubDesigns';
import { TextField } from './ui';

interface TopBarProps {
  onGallery: () => void;
  onImport: (file: File) => void;
  onExportJson: () => void;
  /** Exporta el ZIP; `mode`: proyecto completo, estático, HTML plano, Astro o Angular. */
  onExportZip: (mode?: 'full' | 'static' | 'plain' | 'astro' | 'angular') => void;
}

/** Builder chrome: back, design name, undo/redo, replay, import/export. */
export function TopBar({ onGallery, onImport, onExportJson, onExportZip }: TopBarProps) {
  const { state, dispatch } = useBuilder();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className={s.topbar}>
      <button type="button" className={s.ghostButton} onClick={onGallery}>
        ← Plantillas
      </button>

      <span className={s.brand}>designed</span>

      <div className={s.topbarName}>
        <TextField
          label=""
          value={state.spec.meta.name}
          placeholder="Nombre del diseño"
          onCommit={(value) => {
            if (typeof value !== 'string' || value.length === 0) return;
            dispatch({
              type: 'update',
              label: 'Nombre del diseño',
              mutate: (draft) => void (draft.meta.name = value),
            });
          }}
        />
      </div>

      <div className={s.topbarSpacer} />

      <button
        type="button"
        className={s.iconButton}
        onClick={() => dispatch({ type: 'undo' })}
        disabled={state.past.length === 0}
        title="Deshacer (Ctrl+Z)"
      >
        ↶
      </button>
      <button
        type="button"
        className={s.iconButton}
        onClick={() => dispatch({ type: 'redo' })}
        disabled={state.future.length === 0}
        title="Rehacer (Ctrl+Shift+Z)"
      >
        ↷
      </button>
      <button
        type="button"
        className={s.iconButton}
        onClick={() => dispatch({ type: 'replay' })}
        title="Repetir animaciones de entrada"
      >
        ▶
      </button>

      <span className={s.divider} />

      <button type="button" className={s.ghostButton} onClick={() => fileInputRef.current?.click()}>
        Importar
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onImport(file);
          event.target.value = '';
        }}
      />
      <GitHubDesigns />
      <button type="button" className={s.ghostButton} onClick={onExportJson}>
        JSON
      </button>
      <button
        type="button"
        className={s.ghostButton}
        title="HTML plano: index.html + styles.css, sin build ni JavaScript"
        onClick={() => onExportZip('plain')}
      >
        🌐 HTML plano
      </button>
      <button
        type="button"
        className={s.ghostButton}
        title="Proyecto Astro estático (build con formato file, sin JavaScript)"
        onClick={() => onExportZip('astro')}
      >
        🚀 Astro
      </button>
      <button
        type="button"
        className={s.ghostButton}
        title="Proyecto Angular standalone (router y HTML seguro, Angular22)"
        onClick={() => onExportZip('angular')}
      >
        🅰 Angular
      </button>
      <button
        type="button"
        className={s.ghostButton}
        title="Solo frontend, sin backend (ideal para hosting estático)"
        onClick={() => onExportZip('static')}
      >
        ↓ ZIP estático
      </button>
      <button type="button" className={s.primaryButton} onClick={() => onExportZip()}>
        ↓ Exportar ZIP
      </button>
    </header>
  );
}
