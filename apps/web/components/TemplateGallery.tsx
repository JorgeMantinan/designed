'use client';

import { PALETTES } from '@designed/palettes';
import type { Palette } from '@designed/palettes';
import { VISUAL_STYLES } from '@designed/schema';
import { useState } from 'react';

import type { AssistantSuggestion } from '../lib/assistant';
import { TEMPLATE_TAGS, TEMPLATES } from '../lib/templates';
import { lightingShortLabel, styleShortLabel } from '../lib/style-labels';

import s from './builder.module.scss';

interface TemplateGalleryProps {
  savedDesignName?: string;
  onPick: (templateId: string, palette: Palette, style: string, lighting?: string) => void;
  onBlank: (palette: Palette, style: string) => void;
  onResume?: () => void;
  onDiscardSaved?: () => void;
  /** Instala una plantilla desde un enlace raw; devuelve null o el error. */
  onInstallUrl: (url: string) => Promise<string | null>;
}

/**
 * First screen of the builder: templates filtered by preference tags plus a
 * palette strip (all51 palettes) and a style strip (the visual presets, so
 * the design is born already finished), with resume/discard for the local
 * save and the community marketplace (install a shared design from a raw
 * URL).
 */
export function TemplateGallery({
  savedDesignName,
  onPick,
  onBlank,
  onResume,
  onDiscardSaved,
  onInstallUrl,
}: TemplateGalleryProps) {
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [paletteId, setPaletteId] = useState(PALETTES[0]?.id ?? '');
  const [styleId, setStyleId] = useState<string>('clean');
  const [installUrl, setInstallUrl] = useState('');
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [askText, setAskText] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<AssistantSuggestion | null>(null);

  const palette = PALETTES.find((item) => item.id === paletteId) ?? PALETTES[0]!;
  const visibleTemplates = TEMPLATES.filter((template) =>
    activeTags.every((tag) => template.tags.includes(tag)),
  );

  const templateName = (id: string | null): string =>
    (id && TEMPLATES.find((template) => template.id === id)?.name) || '—';
  const paletteName = (id: string | null): string =>
    (id && PALETTES.find((item) => item.id === id)?.name) || '—';

  /**
   * Consulta al asistente: la receta validada se pinta en la galería y
   * preselecciona paleta y estilo para que el usuario vea la propuesta
   * antes de confirmar con "Crear la web".
   */
  const handleAsk = async (): Promise<void> => {
    const message = askText.trim();
    if (message.length < 3 || asking) return;
    setAsking(true);
    setAskError(null);
    setSuggestion(null);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = (await response.json().catch(() => null)) as AssistantSuggestion & {
        errors?: string[];
      };
      if (!response.ok || typeof data.reply !== 'string') {
        setAskError(data.errors?.[0] ?? `Error HTTP ${response.status}`);
        return;
      }
      setSuggestion(data);
      if (data.paletteId) setPaletteId(data.paletteId);
      if (data.style) setStyleId(data.style);
    } catch {
      setAskError('Sin respuesta del servidor. Inténtalo de nuevo.');
    } finally {
      setAsking(false);
    }
  };

  /** Genera la web con la receta propuesta (o la paleta/estilo elegidos). */
  const applySuggestion = (): void => {
    if (!suggestion?.templateId) return;
    onPick(suggestion.templateId, palette, styleId, suggestion.lighting ?? 'none');
  };

  const toggleTag = (tag: string): void => {
    setActiveTags((tags) =>
      tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag],
    );
  };

  const handleInstall = async (): Promise<void> => {
    const url = installUrl.trim();
    if (!url || installing) return;
    setInstalling(true);
    setInstallError(null);
    const error = await onInstallUrl(url);
    setInstalling(false);
    if (error) setInstallError(error);
    // Sin error: el padre carga el diseño y la galería se desmonta.
  };

  return (
    <div className={s.gallery}>
      <header className={s.galleryHeader}>
        <span className={s.brand}>designed</span>
        <h1 className={s.galleryTitle}>Elige por dónde empezar</h1>
        <p className={s.gallerySubtitle}>
          Selecciona una plantilla y una paleta. Todo se puede cambiar después, sección por sección.
        </p>
      </header>

      {savedDesignName && onResume && (
        <div className={s.resumeCard}>
          <div>
            <strong>Tienes un diseño guardado:</strong> {savedDesignName}
          </div>
          <div className={s.buttonRow}>
            <button type="button" className={s.primaryButton} onClick={onResume}>
              Continuar
            </button>
            {onDiscardSaved && (
              <button type="button" className={s.ghostButton} onClick={onDiscardSaved}>
                Descartar
              </button>
            )}
          </div>
        </div>
      )}

      <section className={s.gallerySection}>
        <h2 className={s.gallerySectionTitle}>Paleta</h2>
        <div className={s.paletteStrip} role="listbox" aria-label="Paletas">
          {PALETTES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={item.id === palette.id}
              className={item.id === palette.id ? s.paletteDotActive : s.paletteDot}
              onClick={() => setPaletteId(item.id)}
              title={`${item.name} (${item.tags.join(', ')})`}
            >
              <span className={s.paletteDotSwatch}>
                <i style={{ background: item.colors.primary }} />
                <i style={{ background: item.colors.secondary }} />
                <i style={{ background: item.colors.accent }} />
                <i style={{ background: item.colors.background }} />
                <i style={{ background: item.colors.surface }} />
              </span>
            </button>
          ))}
        </div>
        <p className={s.galleryHint}>
          Paleta seleccionada: <strong>{palette.name}</strong>
        </p>
      </section>

      <section className={s.gallerySection}>
        <h2 className={s.gallerySectionTitle}>Estilo</h2>
        <div className={s.tagRow} role="listbox" aria-label="Estilos">
          {VISUAL_STYLES.map((style) => (
            <button
              key={style}
              type="button"
              role="option"
              aria-selected={style === styleId}
              className={style === styleId ? s.tagActive : s.tag}
              onClick={() => setStyleId(style)}
              title={style}
            >
              {styleShortLabel(style)}
            </button>
          ))}
        </div>
        <p className={s.galleryHint}>
          El estilo es una capa de acabado sobre la paleta: cambia tipografía, radios, sombras y
          fotos, pero nunca los colores. Todo se puede cambiar después.
        </p>
      </section>

      <section className={s.gallerySection}>
        <h2 className={s.gallerySectionTitle}>Asistente con IA</h2>
        <p className={s.galleryHint}>
          Cuéntame qué web quieres y elijo por ti plantilla, paleta, estilo e iluminación del
          catálogo.
        </p>
        <form
          className={s.installRow}
          onSubmit={(event) => {
            event.preventDefault();
            void handleAsk();
          }}
        >
          <input
            className={s.input}
            type="text"
            value={askText}
            placeholder="Una web para mi cafetería de especialidad, cálida y con fotos de los pasteles…"
            aria-label="Describe la web que quieres"
            maxLength={600}
            onChange={(event) => {
              setAskText(event.target.value);
              setAskError(null);
            }}
          />
          <button
            type="submit"
            className={s.primaryButton}
            disabled={asking || askText.trim().length < 3}
          >
            {asking ? 'Pensando…' : 'Buscar opciones'}
          </button>
        </form>
        {askError && (
          <p className={s.installError} role="alert">
            {askError}
          </p>
        )}
        {suggestion && (
          <div className={s.resumeCard} role="status">
            <div>
              <p className={s.galleryHint}>{suggestion.reply}</p>
              <p className={s.galleryHint}>
                Receta: <strong>{templateName(suggestion.templateId)}</strong> ·{' '}
                <strong>{paletteName(suggestion.paletteId)}</strong> ·{' '}
                <strong>{styleShortLabel(suggestion.style ?? 'clean')}</strong>
                {suggestion.lighting && suggestion.lighting !== 'none' && (
                  <>
                    {' '}
                    · <strong>{lightingShortLabel(suggestion.lighting)}</strong>
                  </>
                )}
              </p>
            </div>
            <div className={s.buttonRow}>
              <button
                type="button"
                className={s.primaryButton}
                disabled={!suggestion.templateId}
                onClick={() => applySuggestion()}
              >
                Crear la web
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={s.gallerySection}>
        <h2 className={s.gallerySectionTitle}>Plantillas</h2>

        <div className={s.tagRow}>
          {TEMPLATE_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              className={activeTags.includes(tag) ? s.tagActive : s.tag}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </button>
          ))}
          {activeTags.length > 0 && (
            <button type="button" className={s.tag} onClick={() => setActiveTags([])}>
              limpiar ✕
            </button>
          )}
        </div>

        <div className={s.templateGrid}>
          {visibleTemplates.map((template) => (
            <button
              key={template.id}
              type="button"
              className={s.templateCard}
              onClick={() => onPick(template.id, palette, styleId)}
            >
              {/* Miniatura: wireframe en miniatura teñido con la paleta elegida */}
              <span className={s.templateMini} aria-hidden="true">
                <i className={s.miniHeader} style={{ background: palette.colors.surface }} />
                <i
                  className={s.miniHero}
                  style={{
                    background: `linear-gradient(135deg, ${palette.colors.primary}, ${palette.colors.accent})`,
                  }}
                />
                {template.tags.includes('4x2') ? (
                  <span className={s.miniGrid4}>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
                      <i key={index} style={{ background: palette.colors.surface }} />
                    ))}
                  </span>
                ) : template.tags.includes('vertical') ? (
                  <span className={s.miniStack}>
                    {[0, 1, 2].map((index) => (
                      <i key={index} style={{ background: palette.colors.surface }} />
                    ))}
                  </span>
                ) : (
                  <span className={s.miniRow}>
                    {[0, 1, 2].map((index) => (
                      <i key={index} style={{ background: palette.colors.surface }} />
                    ))}
                  </span>
                )}
                <i className={s.miniFooter} style={{ background: palette.colors.surface }} />
              </span>
              <span className={s.templateName}>{template.name}</span>
              <span className={s.templateDescription}>{template.description}</span>
            </button>
          ))}

          <button
            type="button"
            className={s.templateCardBlank}
            onClick={() => onBlank(palette, styleId)}
          >
            <span className={s.templateMini} aria-hidden="true">
              <i className={s.miniHeader} style={{ background: palette.colors.surface }} />
              <i className={s.miniHero} style={{ background: palette.colors.surface }} />
              <i className={s.miniFooter} style={{ background: palette.colors.surface }} />
            </span>
            <span className={s.templateName}>⌗ Diseño en blanco</span>
            <span className={s.templateDescription}>
              Una sola sección con un título para empezar de cero.
            </span>
          </button>
        </div>

        {visibleTemplates.length === 0 && (
          <p className={s.galleryHint}>
            Ninguna plantilla cumple todas esas preferencias. Quita algún filtro.
          </p>
        )}
      </section>

      <section className={s.gallerySection}>
        <h2 className={s.gallerySectionTitle}>Plantillas de la comunidad</h2>
        <p className={s.galleryHint}>
          Pega un enlace <strong>raw</strong> de GitHub con un diseño JSON y se instala aquí. Para
          compartir el tuyo: exporta el JSON, súbelo a un gist y comparte su enlace raw.
        </p>
        <form
          className={s.installRow}
          onSubmit={(event) => {
            event.preventDefault();
            void handleInstall();
          }}
        >
          <input
            className={s.input}
            type="url"
            inputMode="url"
            value={installUrl}
            placeholder="https://raw.githubusercontent.com/…/diseno.json"
            aria-label="Enlace de la plantilla"
            onChange={(event) => {
              setInstallUrl(event.target.value);
              setInstallError(null);
            }}
          />
          <button
            type="submit"
            className={s.primaryButton}
            disabled={installing || installUrl.trim() === ''}
          >
            {installing ? 'Instalando…' : 'Instalar'}
          </button>
        </form>
        {installError && (
          <p className={s.installError} role="alert">
            {installError}
          </p>
        )}
      </section>
    </div>
  );
}
