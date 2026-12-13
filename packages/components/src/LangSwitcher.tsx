'use client';

import { cx } from './cx';

import s from './LangSwitcher.module.scss';

export interface LangSwitcherProps {
  /** Idiomas disponibles, códigos cortos ('es', 'en'). */
  langs: readonly string[];
  /** Idioma activo. */
  value: string;
  onChange: (lang: string) => void;
  className?: string;
}

/**
 * Conmutador de idioma del sitio exportado (píldora fija abajo a la derecha).
 *
 * Solo lo monta `App.tsx` cuando el diseño tiene traducciones: el builder lo
 * omite a propósito (allí el idioma se cambia en el panel de Diseño).
 */
export function LangSwitcher({ langs, value, onChange, className }: LangSwitcherProps) {
  if (langs.length < 2) return null;

  return (
    <div className={cx(s.switcher, className)} role="group" aria-label="Idioma">
      {langs.map((lang) => (
        <button
          key={lang}
          type="button"
          className={lang === value ? s.active : s.item}
          aria-pressed={lang === value}
          onClick={() => onChange(lang)}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
