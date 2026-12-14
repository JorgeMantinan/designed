'use client';

import { DesignRenderer, LangSwitcher } from '@designed/components';
import { useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';

import { isSpecMessage } from '../../../lib/preview-messages';
import type { SpecMessage } from '../../../lib/preview-messages';
import type { Selection } from '../../../lib/store';

import s from '../../../components/builder.module.scss';

/**
 * Preview embebida en un iframe por `components/Preview.tsx`:
 *
 * - El ancho del iframe es el viewport REAL, así que las media queries del
 *   diseño responden al dispositivo elegido (escritorio/tablet/móvil).
 * - Recibe el spec por postMessage y devuelve selecciones y navegación.
 * - Los controles interactivos (burger, carrusel, FAQ, formulario) conservan
 *   su clic; el resto selecciona el nodo más cercano con `data-node`.
 */

function selectionFromTarget(target: HTMLElement): Selection | null {
  const node = target.closest('[data-node]');
  if (!node) return null;
  const kind = node.getAttribute('data-node');
  const nodeId = node.getAttribute('data-id');
  const sectionId = node.getAttribute('data-section');

  // Header/footer son zonas únicas (sin ids).
  if (kind === 'header') return { kind: 'header' };
  if (kind === 'footer') return { kind: 'footer' };
  if (!nodeId) return null;

  if (kind === 'section') return { kind: 'section', id: nodeId };
  if (kind === 'row' && sectionId) return { kind: 'row', sectionId, id: nodeId };
  if (kind === 'column' && sectionId) return { kind: 'column', sectionId, id: nodeId };
  if (kind === 'component' && sectionId) return { kind: 'component', sectionId, id: nodeId };
  return null;
}

export default function PreviewPage() {
  const [message, setMessage] = useState<SpecMessage | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      if (isSpecMessage(event.data)) setMessage(event.data);
    };

    window.addEventListener('message', onMessage);
    // Handshake: pido el estado actual al editor (si estoy solo, nadie responde).
    window.parent.postMessage({ source: 'dsg-preview', type: 'ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const post = (payload: Parameters<typeof window.parent.postMessage>[0]): void => {
    window.parent.postMessage(payload, window.location.origin);
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement;
    const anchor = target.closest('a');

    if (anchor) {
      const href = anchor.getAttribute('href') ?? '';
      // Ruta de página ('/tienda' o '#/tienda') → el editor cambia de página.
      const path = href.startsWith('#/') ? href.slice(1) : href.startsWith('/') ? href : null;
      if (path !== null) {
        event.preventDefault();
        event.stopPropagation();
        post({ source: 'dsg-preview', type: 'navigate', path });
        return;
      }
      // Ancla pura (#servicios): scroll nativo DENTRO del iframe (real).
    }

    // Los controles interactivos conservan su clic (burger, FAQ, formulario…).
    if (target.closest('button, input, select, textarea, summary, label')) return;

    const selection = selectionFromTarget(target);
    if (selection) {
      event.stopPropagation();
      post({ source: 'dsg-preview', type: 'select', selection });
    }
  };

  if (!message) {
    // Esperando el spec del editor (handshake de ~un frame).
    return <div className={s.previewCanvas} aria-hidden="true" />;
  }

  // Idiomas disponibles: el base + los traducidos (mismo criterio que el
  // App exportado; sin traducciones no se muestra el conmutador).
  const spec = message.spec;
  const langs = [...new Set([spec.meta.baseLang ?? 'es', ...Object.keys(spec.translations ?? {})])];

  return (
    <div className={s.previewCanvas} onClickCapture={onClickCapture}>
      <DesignRenderer key={message.previewKey} spec={spec} pageId={message.pageId ?? undefined} />
      {langs.length > 1 && (
        <LangSwitcher
          langs={langs}
          value={spec.meta.lang ?? 'es'}
          onChange={(lang) => post({ source: 'dsg-preview', type: 'lang', lang })}
        />
      )}
    </div>
  );
}
