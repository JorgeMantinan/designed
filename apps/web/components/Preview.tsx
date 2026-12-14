'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { PREVIEW_FRAME_TITLE, isPreviewMessage } from '../lib/preview-messages';
import type { SpecMessage, ViewportMode } from '../lib/preview-messages';
import { useBuilder } from '../lib/store';

import s from './builder.module.scss';

const VIEWPORTS: ReadonlyArray<{ mode: ViewportMode; label: string }> = [
  { mode: 'desktop', label: '🖥 Escritorio' },
  { mode: 'tablet', label: '📋 Tablet' },
  { mode: 'mobile', label: '📱 Móvil' },
];

/**
 * Live preview rendered inside an IFRAME (`/builder/preview`).
 *
 * Why an iframe: the design's media queries must respond to the PREVIEW
 * width, not to the browser window — otherwise "tablet/mobile" would be a
 * lie. The iframe viewport is real, so `position: fixed`, sticky menus and
 * breakpoints behave exactly as in the exported site. The spec travels by
 * postMessage; clicks inside the iframe select nodes and page links switch
 * the active page, just like before.
 */
export function Preview() {
  const { state, dispatch } = useBuilder();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [viewport, setViewport] = useState<ViewportMode>('desktop');

  // Último estado para poder reenviarlo cuando el iframe pide el handshake.
  const latest = useRef<SpecMessage>({
    source: 'dsg-builder',
    type: 'spec',
    spec: state.source,
    pageId: state.activePageId,
    previewKey: state.previewKey,
  });

  // Se actualiza en un effect (nunca durante el render, según react-hooks/refs)
  // y ANTES del effect de envío: ambos corren en orden de declaración.
  useEffect(() => {
    latest.current = {
      source: 'dsg-builder',
      type: 'spec',
      spec: state.source,
      pageId: state.activePageId,
      previewKey: state.previewKey,
    };
  }, [state.source, state.activePageId, state.previewKey]);

  const send = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(latest.current, window.location.origin);
  }, []);

  // Envía el spec al iframe en cada cambio (diseño, página activa, replay).
  useEffect(() => {
    send();
  }, [send, state.source, state.activePageId, state.previewKey]);

  // Handshake + mensajes de vuelta (selección y navegación).
  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!isPreviewMessage(data)) return;

      if (data.type === 'ready') {
        send();
        return;
      }
      if (data.type === 'select') {
        dispatch({ type: 'select', selection: data.selection });
        return;
      }
      if (data.type === 'navigate') {
        // '/tienda' o '#/tienda' → cambia la página activa en el editor.
        const path = data.path.startsWith('#/') ? data.path.slice(1) : data.path;
        if (path === '/') dispatch({ type: 'page', pageId: null });
        else {
          const page = latest.current.spec.pages.find((item) => item.path === path);
          if (page) dispatch({ type: 'page', pageId: page.id });
        }
        return;
      }
      if (data.type === 'lang') {
        // El conmutador de la preview cambia el idioma del sitio (mismo
        // efecto que el selector del panel de Diseño).
        if (data.lang !== 'es' && data.lang !== 'en') return;
        const lang = data.lang;
        dispatch({
          type: 'update',
          label: 'Idioma',
          mutate: (draft) => void (draft.meta.lang = lang),
        });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [dispatch, send]);

  return (
    <div className={s.previewArea}>
      <div className={s.viewportRow} role="group" aria-label="Tamaño de la vista previa">
        {VIEWPORTS.map((item) => (
          <button
            key={item.mode}
            type="button"
            className={viewport === item.mode ? s.tabActive : s.tab}
            aria-pressed={viewport === item.mode}
            onClick={() => setViewport(item.mode)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <iframe
        ref={frameRef}
        id="dsg-preview-frame"
        title={PREVIEW_FRAME_TITLE}
        data-viewport={viewport}
        className={s.previewFrame}
        src="/builder/preview"
      />
    </div>
  );
}
