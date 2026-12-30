import { flattenTokens } from '@designed/tokens';
import { DEFAULT_RADIUS, DEFAULT_SHADOW } from '@designed/schema';
import type { DesignSpec } from '@designed/schema';
import type { CSSProperties } from 'react';

import { cx } from './cx';
import { Footer } from './footer/Footer';
import { Header } from './header/Header';
import { DesignLangProvider } from './lang';
import { Section } from './sections/Section';
import { applyTranslations } from './translations';

export interface DesignRendererProps {
  spec: DesignSpec;
  /** Extra page to render; omitted = home page (sections at the spec root). */
  pageId?: string;
}

// Caché de un solo uso por valor de theme: `flattenTokens` hace cálculos de
// contraste por token y el spec cambia en cada edición aunque el tema no
// (ediciones de texto, reordenados…). Clave por JSON del theme para que dos
// DesignRenderer distintos (preview, tests) no compartan estado inválido.
let lastThemeJson: string | null = null;
let lastThemeVars: CSSProperties | null = null;

function cssVariablesFor(spec: DesignSpec): CSSProperties {
  const json = JSON.stringify(spec.theme);
  if (json === lastThemeJson && lastThemeVars) return lastThemeVars;

  const variables = Object.fromEntries(
    Object.entries(flattenTokens(spec.theme)).map(([name, value]) => [`--${name}`, value]),
  ) as CSSProperties;
  lastThemeJson = json;
  lastThemeVars = variables;
  return variables;
}

/**
 * Renders a full design (header + sections + footer) from a DesignSpec.
 * Injects the theme as CSS custom properties on the root element, so the
 * preview restyles instantly when the user changes palette or tokens.
 *
 * Multi-page: `pageId` selects an entry of `spec.pages`; chrome (header +
 * footer) always comes from the spec root, so every page shares the menu.
 *
 * i18n: `spec.translations[meta.lang]` overrides the text fields for the
 * active language (structure stays shared); with no translations the spec
 * renders as-is.
 *
 * Load the global stylesheets once in the app entry (tokens, base y motion).
 */
export function DesignRenderer({ spec, pageId }: DesignRendererProps) {
  const design = applyTranslations(spec);
  const page = pageId ? design.pages.find((item) => item.id === pageId) : undefined;
  const sections = page?.sections ?? design.sections;
  /** Public path of the rendered page ('/' = home): drives the active menu link. */
  const activePath = page ? page.path : '/';
  const cssVariables = cssVariablesFor(design);

  // Personalización de esquinas/sombras: los estilos visuales redeclaran
  // --radius-*/--shadow-* en los hijos (`[data-style] > *`) y esa declaración
  // directa pisa la HERENCIA desde el raíz (donde van los tokens inline) —
  // el ajuste del usuario nunca llegaría. El raíz marca el conflicto con
  // `data-custom-*` y global.scss re-propaga el valor del usuario en los
  // hijos (ganando por orden de fuente a igual especificidad).
  const customRadius =
    design.theme.radius !== undefined &&
    (['sm', 'md', 'lg'] as const).some((key) => design.theme.radius?.[key] !== DEFAULT_RADIUS[key]);
  const customShadow =
    design.theme.shadow !== undefined &&
    (['sm', 'md', 'lg'] as const).some((key) => design.theme.shadow?.[key] !== DEFAULT_SHADOW[key]);

  // Fuerza de las capas de luz (slider "Intensidad"): fracción0-1,
  // siempre presente — la heredan la global, las de sección y las de
  // botón (en HTML plano se emite el mismo valor en :root).
  const lightingVars = {
    '--lighting-opacity': String((design.theme.lightingIntensity ?? 100) / 100),
  } as CSSProperties;

  // Layout-aware root classes: fixed sidebars/bottom bar reserve space.
  const layoutClasses = cx(
    `dsg-nav-${design.header.layout}`,
    design.header.layout === 'sidebar' &&
      `dsg-nav-sidebar-${design.header.sidebarPosition ?? 'left'}`,
  );

  return (
    <DesignLangProvider lang={design.meta.lang}>
      <div
        className={cx('dsg-root', layoutClasses)}
        style={{ ...cssVariables, ...lightingVars }}
        data-style={design.theme.style === 'clean' ? undefined : design.theme.style}
        data-lighting={design.theme.lighting === 'none' ? undefined : design.theme.lighting}
        data-custom-radius={customRadius || undefined}
        data-custom-shadow={customShadow || undefined}
      >
        {/* Filtro SVG compartido: lo usa el hover "líquido"
            (data-hover='liquid' → filter: url('#dsg-liquid')). */}
        <svg className="dsg-defs" aria-hidden="true" focusable="false" width="0" height="0">
          <defs>
            <filter id="dsg-liquid" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.012 0.02"
                numOctaves="2"
                seed="7"
                result="noise"
              >
                <animate
                  attributeName="baseFrequency"
                  values="0.012 0.02;0.022 0.014;0.012 0.02"
                  dur="5s"
                  repeatCount="indefinite"
                />
              </feTurbulence>
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="16"
                xChannelSelector="R"
                yChannelSelector="G"
              >
                <animate
                  attributeName="scale"
                  values="12;20;12"
                  dur="5s"
                  repeatCount="indefinite"
                />
              </feDisplacementMap>
            </filter>
          </defs>
        </svg>
        {/* El menú inferior se renderiza DESPUÉS del contenido: así
            position:sticky funciona (anclado al final del flujo). */}
        {/* Ruta pública de la página mostrada: resalta el enlace activo del menú. */}
        {design.header.layout !== 'bottom' && <Header {...design.header} activePath={activePath} />}
        <main className="dsg-main">
          {sections.map((section) => (
            <Section key={section.id} {...section} />
          ))}
        </main>
        {design.header.layout === 'bottom' && <Header {...design.header} activePath={activePath} />}
        <Footer {...design.footer} />
      </div>
    </DesignLangProvider>
  );
}
