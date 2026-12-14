import type { DesignSpec } from '@designed/schema';

import type { Selection } from './store';

/**
 * Mensajes entre el editor (parent) y la preview embebida en un iframe.
 *
 * La preview vive en `/builder/preview` dentro de un iframe: así el ancho del
 * marco es el viewport REAL y las media queries del diseño responden al
 * dispositivo elegido (escritorio/tablet/móvil) en lugar de a la ventana del
 * navegador. El spec viaja por postMessage (mismo origen) en ambos sentidos.
 */

export const PREVIEW_FRAME_TITLE = 'Vista previa del diseño';

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';

/** Editor → iframe: estado completo del diseño. */
export interface SpecMessage {
  source: 'dsg-builder';
  type: 'spec';
  spec: DesignSpec;
  pageId: string | null;
  previewKey: number;
}

/** Iframe → editor: handshakes, selecciones, navegación e idioma. */
export type PreviewMessage =
  | { source: 'dsg-preview'; type: 'ready' }
  | { source: 'dsg-preview'; type: 'select'; selection: Selection }
  | { source: 'dsg-preview'; type: 'navigate'; path: string }
  /** El conmutador ES/EN de la preview pide cambiar el idioma del sitio. */
  | { source: 'dsg-preview'; type: 'lang'; lang: string };

export function isSpecMessage(data: unknown): data is SpecMessage {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { source?: unknown }).source === 'dsg-builder' &&
    (data as { type?: unknown }).type === 'spec'
  );
}

export function isPreviewMessage(data: unknown): data is PreviewMessage {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { source?: unknown }).source === 'dsg-preview'
  );
}
