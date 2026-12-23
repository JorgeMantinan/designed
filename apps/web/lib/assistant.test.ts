import { describe, expect, it } from 'vitest';

import { buildCatalogPrompt, parseAssistantReply } from './assistant';

describe('buildCatalogPrompt', () => {
  it('lista plantillas, paletas, estilos e iluminación con sus ids', () => {
    const prompt = buildCatalogPrompt();

    expect(prompt).toContain('PLANTILLAS (templateId):');
    expect(prompt).toContain('- landing-clasica:');
    expect(prompt).toContain('PALETAS (paletteId):');
    expect(prompt).toContain('ESTILOS VISUALES (style):');
    expect(prompt).toContain('- cyberpunk:');
    expect(prompt).toContain('ILUMINACION FOTOGRAFICA (lighting):');
    expect(prompt).toContain('- golden-hour:');
  });

  it('incluye las etiquetas de estilo (no solo los ids crudos)', () => {
    expect(buildCatalogPrompt()).toContain('Pop art — trama halftone');
  });
});

describe('parseAssistantReply', () => {
  it('acepta una receta válida con todos los ids del catálogo', () => {
    const suggestion = parseAssistantReply(
      JSON.stringify({
        reply: 'Elijo una landing clásica con paleta oscura y estilo cyberpunk.',
        templateId: 'landing-clasica',
        paletteId: 'onix',
        style: 'cyberpunk',
        lighting: 'neon-light',
      }),
    );

    expect(suggestion).not.toBeNull();
    expect(suggestion?.templateId).toBe('landing-clasica');
    expect(suggestion?.paletteId).toBe('onix');
    expect(suggestion?.style).toBe('cyberpunk');
    expect(suggestion?.lighting).toBe('neon-light');
    expect(suggestion?.reply).toContain('landing clásica');
  });

  it('tolera ```json …``` alrededor de la respuesta', () => {
    const suggestion = parseAssistantReply(
      '```json\n{"reply":"Propuesta.","templateId":"restaurante"}\n```',
    );

    expect(suggestion?.templateId).toBe('restaurante');
    expect(suggestion?.paletteId).toBeNull();
  });

  it('descarta ids inventados sin perder el resto de la receta', () => {
    const suggestion = parseAssistantReply(
      JSON.stringify({
        reply: 'Buena opción.',
        templateId: 'web-de-marte',
        paletteId: 'neon-que-no-existe',
        style: 'steampunk',
        lighting: 'stage-light',
      }),
    );

    expect(suggestion?.templateId).toBeNull();
    expect(suggestion?.paletteId).toBeNull();
    expect(suggestion?.style).toBeNull();
    expect(suggestion?.lighting).toBeNull();
    expect(suggestion?.reply).toBe('Buena opción.');
  });

  it('rechaza JSON sin reply y contenido que no es JSON', () => {
    expect(parseAssistantReply('{"templateId":"landing-clasica"}')).toBeNull();
    expect(parseAssistantReply('lo siento, no puedo')).toBeNull();
    expect(parseAssistantReply('')).toBeNull();
  });

  it('recorta replies demasiado largos', () => {
    const suggestion = parseAssistantReply(JSON.stringify({ reply: 'x'.repeat(2000) }));

    expect(suggestion?.reply.length).toBe(600);
  });
});
