'use client';

import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

/**
 * Idioma de los textos internos del sitio (meta.lang del diseño): unidades
 * del contador, aria-labels del menú y newsletter. El contenido editable
 * (títulos, textos) lo escribe el usuario en su idioma.
 */
export type DesignLang = 'es' | 'en';

const LangContext = createContext<DesignLang>('es');

export function DesignLangProvider({ lang, children }: { lang?: DesignLang; children: ReactNode }) {
  return <LangContext.Provider value={lang ?? 'es'}>{children}</LangContext.Provider>;
}

export function useDesignLang(): DesignLang {
  return useContext(LangContext);
}
