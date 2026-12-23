import { PALETTES } from '@designed/palettes';
import { LIGHTING_STYLES, VISUAL_STYLES } from '@designed/schema';

import { LIGHTING_LABELS, STYLE_LABELS } from './style-labels';
import { TEMPLATES } from './templates';

/** Receta que el asistente propone: todo validado contra el catálogo. */
export interface AssistantSuggestion {
  /** Respuesta corta en español explicando la elección. */
  reply: string;
  templateId: string | null;
  paletteId: string | null;
  style: string | null;
  lighting: string | null;
}

/**
 * Catálogo compacto que recibe la IA: solo ids, nombres y etiquetas —
 * con eso basta para orientar la elección sin inflar el prompt.
 */
export function buildCatalogPrompt(): string {
  const templates = TEMPLATES.map(
    (template) =>
      `- ${template.id}: ${template.name} — ${template.description} [${template.tags.join(', ')}]`,
  ).join('\n');
  const palettes = PALETTES.map(
    (palette) => `- ${palette.id}: ${palette.name} [${palette.tags.join(', ')}]`,
  ).join('\n');
  const styles = VISUAL_STYLES.map((style) => `- ${style}: ${STYLE_LABELS[style] ?? style}`).join(
    '\n',
  );
  const lightings = LIGHTING_STYLES.map(
    (lighting) => `- ${lighting}: ${LIGHTING_LABELS[lighting] ?? lighting}`,
  ).join('\n');

  return [
    'PLANTILLAS (templateId):',
    templates,
    '',
    'PALETAS (paletteId):',
    palettes,
    '',
    'ESTILOS VISUALES (style):',
    styles,
    '',
    'ILUMINACION FOTOGRAFICA (lighting):',
    lightings,
  ].join('\n');
}

/**
 * Extrae y valida la receta de la respuesta del proveedor. Cualquier id
 * que no exista en el catálogo se descarta (null) en vez de rechazar
 * la respuesta entera: la IA puede fallar en un campo sin perder el resto.
 * Tolera ```json …``` alrededor del contenido.
 */
export function parseAssistantReply(raw: string): AssistantSuggestion | null {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const data = parsed as Record<string, unknown>;
  const reply = typeof data.reply === 'string' ? data.reply.trim().slice(0, 600) : '';
  if (!reply) return null;

  const pickId = (value: unknown, ids: readonly string[]): string | null =>
    typeof value === 'string' && ids.includes(value) ? value : null;

  return {
    reply,
    templateId: pickId(
      data.templateId,
      TEMPLATES.map((template) => template.id),
    ),
    paletteId: pickId(
      data.paletteId,
      PALETTES.map((palette) => palette.id),
    ),
    style: pickId(data.style, VISUAL_STYLES),
    lighting: pickId(data.lighting, LIGHTING_STYLES),
  };
}
