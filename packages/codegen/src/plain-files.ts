import { applyTranslations } from '@designed/components/translations';
import type {
  AnimationInput,
  BackgroundSpec,
  ButtonSpec,
  ColumnSpec,
  ComponentSpec,
  DesignSpec,
  FooterSpec,
  HeaderSpec,
  ImageOverlaySpec,
  PageSpec,
  RowSpec,
  SectionSpec,
} from '@designed/schema';
import { DEFAULT_RADIUS, DEFAULT_SHADOW } from '@designed/schema';
import { flattenTokens } from '@designed/tokens';

import type { ExportedFile } from './index';
import { slugify } from './static-files';

/**
 * Export "HTML plano": páginas HTML estáticas + un `styles.css`, sin
 * JavaScript, sin build y sin dependencias. Pensado para subir el ZIP tal
 * cual a cualquier hosting (o abrir `index.html` directamente).
 *
 * Decisiones de diseño:
 * - Semántica primero: `header`/`nav`/`main`/`section`/`footer`, headings
 *   con su nivel real y `<details>` para las FAQs (nativo, accesible y sin
 *   scripts).
 * - Sin JS no hay interacciones programáticas: el carrusel se apila, el
 *   countdown muestra su fecha (o el texto de expiración si ya pasó), el
 *   menú móvil es una nav que envuelve, y los formularios hacen GET
 *   (falta backend por definición).
 * - Estilos: tokens del tema como variables CSS en `styles.css` + una base
 *   razonada (grid de12 columnas, cards, botones). Los valores dinámicos
 *   (color de sección, alineaciones, spans) viajan en `style=` inline.
 * - Enlaces internos reescritos a ficheros planos: `/` → `index.html`,
 *   `/tienda` → `tienda.html`; externos, `#…`, `mailto:` y `tel:` intactos.
 * - TODO texto de usuario pasa por `esc()`: el HTML generado no puede
 *   inyectar marcado (ni robar foco, ni ejecutar nada — de hecho no hay
 *   ningún `<script>` en el resultado).
 */

/** Escapes de texto/atributo: el contenido del spec es dato, no marcado. */
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

/** `style="…"` con las pares indicadas; cadena vacía si no hay estilos. */
function styleAttr(styles: string[]): string {
  const value = styles.filter(Boolean).join('; ');
  return value ? ` style="${esc(value)}"` : '';
}

/** #RGB / #RRGGBB / #RRGGBBAA → `rgba(r,g,b,a)` con la intensidad dada. */
function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3 || clean.length === 4 ? clean.slice(0, 3).split('').join('') : clean;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 100) / 100;
  return `rgba(${r},${g},${b},${a})`;
}

/** Blanco o negro, lo que resulte más legible sobre el color dado (AA). */
function bestOn(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3 || clean.length === 4 ? clean.slice(0, 3).split('').join('') : clean;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  // Luminancia relativa aproximada en sRGB (suficiente para elegir el tinta).
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140 ? '#000000' : '#ffffff';
}

/** Mapa ruta pública → fichero plano (`/` → `index.html`, `/tienda` → …). */
export function hrefMap(design: DesignSpec): Map<string, string> {
  const map = new Map<string, string>([['/', 'index.html']]);
  for (const page of design.pages) {
    map.set(page.path, `${slugify(page.path.replace(/^\//, ''))}.html`);
  }
  return map;
}

/**
 * Reescribe un href del spec al mundo plano: solo las rutas internas del
 * propio sitio cambian; fragmentos, externos y `mailto:`/`tel:` pasan tal
 * cual. Una ruta interna desconocida (no es página del diseño) se deja
 * como está en lugar de inventar un destino.
 */
function rewriteHref(href: string, files: Map<string, string>): string {
  if (!href || href.startsWith('#')) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return href;

  const hashAt = href.indexOf('#');
  const base = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const hash = hashAt >= 0 ? href.slice(hashAt) : '';
  if (base === '') return href;
  if (base.startsWith('/uploads/')) return `uploads/${base.slice('/uploads/'.length)}${hash}`;
  const target = files.get(base);
  return target ? `${target}${hash}` : href;
}

/** Mismo criterio que los href, pero para `src`/`background: url(…)`. */
function rewriteSrc(src: string): string {
  return rewriteHref(src, new Map());
}

function gradientCss(gradient: {
  type: 'linear' | 'radial' | 'conic';
  angle: number;
  stops: { color: string; position?: number }[];
}): string {
  const stops = gradient.stops
    .map((stop) => `${stop.color}${stop.position == null ? '' : ` ${stop.position}%`}`)
    .join(', ');
  if (gradient.type === 'radial') return `radial-gradient(circle, ${stops})`;
  if (gradient.type === 'conic') return `conic-gradient(${stops})`;
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}

/** Capa de sombreado sobre imágenes y fondos (gradient/duotone/vignette). */
function overlayCss(overlay: ImageOverlaySpec): string {
  const DIRS: Record<string, string> = {
    'to-right': 'to right',
    'to-left': 'to left',
    'to-bottom': 'to bottom',
    'to-top': 'to top',
    'to-bottom-right': 'to bottom right',
    'to-bottom-left': 'to bottom left',
    'to-top-right': 'to top right',
    'to-top-left': 'to top left',
  };
  const alpha = hexToRgba(overlay.color, overlay.intensity);

  if (overlay.type === 'vignette') {
    return `background: radial-gradient(circle at center, transparent 45%, ${alpha} 100%)`;
  }
  const dir = DIRS[overlay.direction] ?? 'to right';
  if (overlay.type === 'duotone' || overlay.colorTo) {
    const to = overlay.colorTo ? hexToRgba(overlay.colorTo, overlay.intensity) : alpha;
    return `background: linear-gradient(${dir}, ${alpha}, ${to})`;
  }
  return `background: linear-gradient(${dir}, ${alpha}, transparent)`;
}

/** Background del spec → declaraciones `style=` (sin la capa interactiva). */
function backgroundCss(background: BackgroundSpec | undefined): string[] {
  if (!background) return [];
  switch (background.type) {
    case 'color':
      return [`background: ${background.color}`];
    case 'gradient':
      return [`background: ${gradientCss(background.gradient)}`];
    case 'image':
      return [
        `background: url('${rewriteSrc(background.src)}') ${background.position}/${background.size} no-repeat${background.fixed ? ' fixed' : ''}`,
      ];
    case 'interactive':
      // Sin JS no hay efectos interactivos: se pinta el color base.
      return [`background: ${background.baseColor ?? 'var(--color-surface)'}`];
  }
}

function overlayHtml(overlay: ImageOverlaySpec | undefined): string {
  if (!overlay) return '';
  return `<span class="dsg-overlay" aria-hidden="true" style="${esc(overlayCss(overlay))}"></span>`;
}

function buttonHtml(button: ButtonSpec, files: Map<string, string>): string {
  const classes = ['btn', `btn-${button.variant}`, `btn-${button.size}`];
  classes.push(`btn-${button.shape === 'theme' ? 'theme' : button.shape}`);
  const styles: string[] = [];
  if (button.color) {
    styles.push(`--btn-color:${button.color}`, `--btn-on:${bestOn(button.color)}`);
  }
  const target = button.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
  const icon = button.icon ? `<span aria-hidden="true">${esc(button.icon)}</span>` : '';
  const lighting =
    button.lighting && button.lighting !== 'none' ? ` data-lighting="${button.lighting}"` : '';
  return (
    `<a class="${classes.join(' ')}" href="${esc(rewriteHref(button.href, files))}"${target}` +
    `${lighting}${styleAttr(styles)}>${icon}${esc(button.label)}</a>`
  );
}

/** Color de texto según el tono (o el color personalizado del usuario). */
function toneStyles(tone: 'default' | 'primary' | 'muted' | 'inverse', color?: string): string[] {
  if (color) return [`color: ${color}`];
  switch (tone) {
    case 'primary':
      return ['color: var(--color-primary-text)'];
    case 'muted':
      return ['color: var(--color-text-muted)'];
    case 'inverse':
      return ['color: var(--color-on-primary)'];
    default:
      return [];
  }
}

const ALIGN_CLASS: Record<string, string> = {
  left: '',
  center: 'align-center',
  right: 'align-right',
};

const HEADING_SIZE_CLASS: Record<string, string> = {
  display: 'h-display',
  xl: 'h-xl',
  lg: 'h-lg',
  md: 'h-md',
  sm: 'h-sm',
};

function componentHtml(component: ComponentSpec, files: Map<string, string>): string {
  // Algunos tipos (badge, divider…) no llevan `animation` en el schema.
  const animation = 'animation' in component ? component.animation : undefined;
  return withHover(componentHtmlInner(component, files), animation);
}

/**
 * Espejo de `useMotion` en React: inyecta `data-hover` + variables de
 * timing (`--hover-*`) en la PRIMERA etiqueta del HTML — el elemento raíz
 * del componente — fusionándolas con un `style` existente (sin duplicar
 * el atributo). Sin hover configurado, el HTML queda intacto.
 */
function withHover(html: string, animation: AnimationInput | undefined): string {
  const hover = animation?.hover;
  if (!hover || hover.type === 'none') return html;
  const vars = `--hover-duration: ${hover.durationMs ?? 200}ms; --hover-easing: ${hover.easing ?? 'ease'}; --hover-intensity: ${hover.intensity ?? 0.5}`;
  const tagEnd = html.indexOf('>');
  if (tagEnd === -1 || !html.startsWith('<')) return html;

  const tag = html.slice(0, tagEnd);
  const rest = html.slice(tagEnd);
  const hoverAttr = ` data-hover="${esc(hover.type)}"`;
  const styleIndex = tag.indexOf(' style="');
  if (styleIndex !== -1) {
    // ` style="` tiene8 caracteres: fusionamos tras la comilla de apertura.
    const merged = `${tag.slice(0, styleIndex)} style="${vars}; ${tag.slice(styleIndex + 8)}`;
    return `${merged}${hoverAttr}${rest}`;
  }
  return `${tag}${hoverAttr} style="${vars}"${rest}`;
}

function componentHtmlInner(component: ComponentSpec, files: Map<string, string>): string {
  switch (component.type) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, component.level));
      const align = ALIGN_CLASS[component.align] ?? '';
      const classes = ['dsg-heading', HEADING_SIZE_CLASS[component.size ?? ''] ?? '', align].filter(
        Boolean,
      );
      const style = toneStyles(component.tone, component.color);
      return `<h${level} class="${classes.join(' ')}"${styleAttr(style)}>${esc(component.text)}</h${level}>`;
    }

    case 'text': {
      const classes = ['dsg-text', ALIGN_CLASS[component.align] ?? ''].filter(Boolean);
      const style = [...toneStyles(component.tone, component.color)];
      if (component.maxWidthPx) style.push(`max-width: ${component.maxWidthPx}px`);
      if (component.maxWidthPx && component.align === 'center') style.push('margin-inline: auto');
      return `<p class="${classes.join(' ')}"${styleAttr(style)}>${esc(component.text)}</p>`;
    }

    case 'buttonGroup': {
      const style = [
        `flex-direction: ${component.direction}`,
        `justify-content: ${component.align === 'center' ? 'center' : component.align === 'right' ? 'flex-end' : 'flex-start'}`,
      ];
      if (component.gapPx) style.push(`gap: ${component.gapPx}px`);
      const buttons = component.buttons.map((button) => buttonHtml(button, files)).join('');
      return `<div class="btn-group"${styleAttr(style)}>${buttons}</div>`;
    }

    case 'badge':
      return `<span class="badge badge-${component.tone}">${esc(component.label)}</span>`;

    case 'image': {
      const classes = [
        'dsg-img',
        component.ratio === 'auto' ? 'ratio-auto' : `ratio-${component.ratio.replace(':', 'x')}`,
      ];
      const style = [
        `border-radius: var(--radius-${component.radius})`,
        component.shadow === 'none' ? '' : `box-shadow: var(--shadow-${component.shadow})`,
      ];
      const img = `<img src="${esc(rewriteSrc(component.src))}" alt="${esc(component.alt)}" loading="lazy">`;
      return `<div class="${classes.join(' ')}"${styleAttr(style)}>${img}${overlayHtml(component.overlay)}</div>`;
    }

    case 'featureCard': {
      const inner =
        (component.icon
          ? `<span class="card-icon" aria-hidden="true">${esc(component.icon)}</span>`
          : '') +
        `<h3 class="card-title">${esc(component.title)}</h3>` +
        `<p class="card-text">${esc(component.text)}</p>`;
      const align = ALIGN_CLASS[component.align] ? ` style="text-align:${component.align}"` : '';
      if (component.href) {
        return `<a class="card feature-card" href="${esc(rewriteHref(component.href, files))}"${align}>${inner}</a>`;
      }
      return `<article class="card feature-card"${align}>${inner}</article>`;
    }

    case 'pricingCard': {
      const features = component.features.map((feature) => `<li>${esc(feature)}</li>`).join('');
      const cta = component.cta ? buttonHtml(component.cta, files) : '';
      return (
        `<article class="card pricing${component.highlighted ? ' pricing--highlight' : ''}">` +
        `<h3 class="pricing-plan">${esc(component.planName)}</h3>` +
        `<p><span class="pricing-amount">${esc(component.currency)}${esc(component.price)}</span> ` +
        `<span class="pricing-period">${esc(component.period)}</span></p>` +
        `<ul class="pricing-features">${features}</ul>${cta}</article>`
      );
    }

    case 'testimonialCard': {
      const stars = '★'.repeat(component.rating) + '☆'.repeat(5 - component.rating);
      const avatar = component.avatarUrl
        ? `<img class="avatar" src="${esc(rewriteSrc(component.avatarUrl))}" alt="" loading="lazy">`
        : '';
      const role = component.role ? `<span>${esc(component.role)}</span>` : '';
      return (
        `<figure class="card testimonial"><blockquote>${esc(component.quote)}</blockquote>` +
        `<figcaption>${avatar}<span><strong>${esc(component.author)}</strong> ${role}</span></figcaption>` +
        `<span class="rating" role="img" aria-label="${component.rating} de 5 estrellas">${stars}</span></figure>`
      );
    }

    case 'stat': {
      const suffix = component.suffix ? esc(component.suffix) : '';
      return (
        `<div class="stat"><span class="stat-value">${esc(component.value)}${suffix}</span>` +
        `<span class="stat-label">${esc(component.label)}</span></div>`
      );
    }

    case 'featureList': {
      const items = component.items
        .map(
          (item) =>
            `<article class="card">` +
            (item.icon
              ? `<span class="card-icon" aria-hidden="true">${esc(item.icon)}</span>`
              : '') +
            `<h3 class="card-title">${esc(item.title)}</h3>` +
            `<p class="card-text">${esc(item.text)}</p></article>`,
        )
        .join('');
      return `<div class="feature-list" style="grid-template-columns: repeat(${component.columns}, minmax(0, 1fr))">${items}</div>`;
    }

    case 'faqList': {
      const items = component.items
        .map(
          (item) =>
            `<details class="faq-item" style="border-radius: var(--radius-${component.radius})">` +
            `<summary>${esc(item.question)}</summary><p>${esc(item.answer)}</p></details>`,
        )
        .join('');
      return `<div class="faq">${items}</div>`;
    }

    case 'logoCloud': {
      const logos = component.logos
        .map(
          (logo) =>
            `<li><img src="${esc(rewriteSrc(logo.src))}" alt="${esc(logo.alt)}" loading="lazy"></li>`,
        )
        .join('');
      const gray = component.grayscale ? ' is-gray' : '';
      return `<ul class="logo-cloud${gray}">${logos}</ul>`;
    }

    case 'carousel': {
      const ratio = component.ratio.replace(':', 'x');
      const slides = component.slides
        .map((slide) => {
          const caption =
            slide.title || slide.text
              ? `<figcaption>${slide.title ? `<strong>${esc(slide.title)}</strong>` : ''}${
                  slide.title && slide.text ? '<br>' : ''
                }${slide.text ? esc(slide.text) : ''}</figcaption>`
              : '';
          return (
            `<figure class="carousel-slide"><div class="dsg-img ratio-${ratio}">` +
            `<img src="${esc(rewriteSrc(slide.src))}" alt="${esc(slide.alt)}" loading="lazy">` +
            `${overlayHtml(component.overlay)}</div>${caption}</figure>`
          );
        })
        .join('');
      return `<div class="carousel">${slides}</div>`;
    }

    case 'divider': {
      if (component.style === 'gradient') {
        const color = component.color ?? 'var(--color-primary)';
        return (
          `<hr class="dsg-divider" style="height: ${component.thicknessPx}px; opacity: 1; ` +
          `background: linear-gradient(90deg, transparent, ${color}, transparent)">`
        );
      }
      if (component.style === 'wave') {
        const stroke = Math.min(10, Math.max(1, component.thicknessPx));
        const color = component.color ?? 'var(--color-primary)';
        return (
          `<div class="dsg-divider dsg-divider--wave" role="separator"` +
          ` aria-orientation="horizontal" style="height: ${Math.max(stroke * 4, 20)}px">` +
          `<svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">` +
          `<path d="M0 30 Q 90 6 180 30 T 360 30 T 540 30 T 720 30 T 900 30 T 1080 30` +
          ` T 1260 30 T 1440 30" fill="none" stroke="${esc(color)}"` +
          ` stroke-width="${stroke}" stroke-linecap="round" /></svg></div>`
        );
      }
      const color = component.color ?? 'var(--color-text-muted)';
      return `<hr class="dsg-divider" style="border-top: ${component.thicknessPx}px ${component.style} ${color}">`;
    }

    case 'spacer':
      return `<div class="spacer" aria-hidden="true" style="height: var(--space-${component.size})"></div>`;

    case 'contactForm': {
      // Sin backend: el formulario hace GET a la propia página. El mensaje
      // de éxito no existe hasta que haya servidor, así que no se pinta.
      return (
        `<form class="dsg-form" method="get" action="">` +
        `<label>Nombre<input class="dsg-input" type="text" name="name" placeholder="${esc(component.namePlaceholder)}" required></label>` +
        `<label>Email<input class="dsg-input" type="email" name="email" placeholder="${esc(component.emailPlaceholder)}" required></label>` +
        `<label>Mensaje<textarea class="dsg-textarea" name="message" placeholder="${esc(component.messagePlaceholder)}" required></textarea></label>` +
        `<button class="btn btn-solid" type="submit">${esc(component.buttonText)}</button></form>`
      );
    }

    case 'countdown': {
      const expired = Number.isNaN(Date.parse(component.target))
        ? true
        : new Date(component.target).getTime() <= Date.now();
      const label = component.label ? `<p class="countdown-label">${esc(component.label)}</p>` : '';
      if (expired) {
        return `<div class="countdown">${label}<p class="countdown-expired">${esc(component.expiredText)}</p></div>`;
      }
      return (
        `<div class="countdown">${label}<p class="countdown-target">` +
        `<time datetime="${esc(component.target)}">${esc(component.target.replace('T', ' '))}</time></p></div>`
      );
    }

    case 'progressBar': {
      const value = Math.min(100, Math.max(0, component.value));
      const head =
        component.label || component.showValue
          ? `<div class="progress-head">${
              component.label ? `<span class="progress-label">${esc(component.label)}</span>` : ''
            }${component.showValue ? `<span class="progress-value">${value}%</span>` : ''}</div>`
          : '';
      return (
        `<div class="progress">${head}` +
        `<div class="progress-track progress-${component.tone}" role="progressbar"` +
        ` aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"` +
        ` aria-label="${esc(component.label ?? 'Progreso')}">` +
        `<div class="progress-fill" style="width: ${value}%"></div></div></div>`
      );
    }

    case 'callout': {
      const ICONS: Record<string, string> = {
        info: '💡',
        success: '✓',
        warning: '⚠️',
        error: '✖',
      };
      const title = component.title ? `<p class="callout-title">${esc(component.title)}</p>` : '';
      return (
        `<aside class="callout callout-${component.tone}">` +
        `<span class="callout-icon" aria-hidden="true">${ICONS[component.tone]}</span>` +
        `<div class="callout-body">${title}<p class="callout-text">${esc(component.text)}</p>` +
        `</div></aside>`
      );
    }

    case 'rating': {
      const stars = Math.round(Math.min(5, Math.max(0, component.value)));
      const label = component.label
        ? `<span class="rating-label">${esc(component.label)}</span>`
        : '';
      return (
        `<span class="rating"><span class="rating-stars" role="img"` +
        ` aria-label="${stars} de 5 estrellas">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}` +
        `</span>${label}</span>`
      );
    }

    case 'figure': {
      const ratio =
        component.ratio === 'auto' ? 'ratio-auto' : `ratio-${component.ratio.replace(':', 'x')}`;
      const caption = component.caption ? `<figcaption>${esc(component.caption)}</figcaption>` : '';
      return (
        `<figure class="dsg-figure"><span class="dsg-img ${ratio}"` +
        ` style="border-radius: var(--radius-${component.radius})">` +
        `<img src="${esc(rewriteSrc(component.src))}" alt="${esc(component.alt)}" loading="lazy">` +
        `</span>${caption}</figure>`
      );
    }

    case 'productCard': {
      const badge = component.badge
        ? `<span class="product-badge">${esc(component.badge)}</span>`
        : '';
      const title = component.href
        ? `<a class="product-name" href="${esc(rewriteHref(component.href, files))}">${esc(component.name)}</a>`
        : `<h3 class="product-name">${esc(component.name)}</h3>`;
      const button = component.button ? buttonHtml(component.button, files) : '';
      return (
        `<article class="card product-card">` +
        `<span class="product-media"><img src="${esc(rewriteSrc(component.image))}"` +
        ` alt="${esc(component.name)}" loading="lazy">${badge}</span>` +
        `<div class="product-body">${title}` +
        `<p class="product-price">${esc(component.currency)}${esc(component.price)}</p>${button}` +
        `</div></article>`
      );
    }

    case 'teamMemberCard': {
      const role = component.role ? `<p class="member-role">${esc(component.role)}</p>` : '';
      const social = component.social.length
        ? `<ul class="member-social">${component.social
            .map(
              (link) =>
                `<li><a href="${esc(rewriteHref(link.href, files))}"` +
                ` aria-label="${esc(link.platform)}" rel="noopener noreferrer">${esc(link.platform)}</a></li>`,
            )
            .join('')}</ul>`
        : '';
      return (
        `<article class="card member-card">` +
        `<img class="member-avatar" src="${esc(rewriteSrc(component.avatar))}"` +
        ` alt="${esc(component.name)}" loading="lazy">` +
        `<h3 class="member-name">${esc(component.name)}</h3>${role}${social}</article>`
      );
    }

    case 'blogPostCard': {
      const excerpt = component.excerpt
        ? `<p class="post-excerpt">${esc(component.excerpt)}</p>`
        : '';
      const title = component.href
        ? `<a href="${esc(rewriteHref(component.href, files))}">${esc(component.title)}</a>`
        : esc(component.title);
      return (
        `<article class="card post-card">` +
        `<span class="post-media"><img src="${esc(rewriteSrc(component.image))}" alt="" loading="lazy"></span>` +
        `<div class="post-body"><time class="post-date">${esc(component.date)}</time>` +
        `<h3 class="post-title">${title}</h3>${excerpt}</div></article>`
      );
    }

    case 'marquee':
      return (
        `<div class="marquee" style="--marquee-duration: ${component.speed}s">` +
        `<div class="marquee-track"><span class="marquee-item">${esc(component.text)}</span>` +
        `<span class="marquee-item" aria-hidden="true">${esc(component.text)}</span>` +
        `</div></div>`
      );

    case 'avatar': {
      const caption = component.name
        ? `<span class="avatar-name">${esc(component.name)}</span>` +
          (component.role ? `<span class="avatar-role">${esc(component.role)}</span>` : '')
        : '';
      return (
        `<span class="avatar avatar-${component.size}">` +
        `<img src="${esc(rewriteSrc(component.src))}" alt="${esc(component.alt || component.name || '')}" loading="lazy">` +
        `${caption}</span>`
      );
    }

    case 'imageCard': {
      const badge = component.badge
        ? `<span class="image-card-badge">${esc(component.badge)}</span>`
        : '';
      const heading = component.href
        ? `<a href="${esc(rewriteHref(component.href, files))}">${esc(component.title)}</a>`
        : esc(component.title);
      const text = component.text ? `<p class="image-card-text">${esc(component.text)}</p>` : '';
      return (
        `<article class="card image-card">` +
        `<span class="image-card-media ratio-${component.ratio.replace(':', 'x')}">` +
        `<img src="${esc(rewriteSrc(component.image))}" alt="" loading="lazy">${badge}</span>` +
        `<div class="image-card-body"><h3 class="image-card-title">${heading}</h3>${text}` +
        `</div></article>`
      );
    }

    case 'steps': {
      const items = component.items
        .map(
          (item, index) =>
            `<li class="step">${component.numbered ? `<span class="step-num" aria-hidden="true">${index + 1}</span>` : ''}` +
            `<div class="step-body"><h3 class="step-title">${esc(item.title)}</h3>` +
            `${item.text ? `<p class="step-text">${esc(item.text)}</p>` : ''}</div></li>`,
        )
        .join('');
      return `<ol class="steps">${items}</ol>`;
    }

    case 'video':
      return (
        `<figure class="dsg-video">` +
        `<video class="video-player" src="${esc(rewriteSrc(component.src))}"` +
        `${component.poster ? ` poster="${esc(rewriteSrc(component.poster))}"` : ''}` +
        // Con scrub no hay JS: el vídeo se reproduce con los controles.
        `${component.controls || component.scrub ? ' controls' : ''} preload="metadata">` +
        `Tu navegador no soporta vídeo HTML5.</video>` +
        `${component.label ? `<figcaption>${esc(component.label)}</figcaption>` : ''}</figure>`
      );

    case 'masonry': {
      const images = component.images
        .map(
          (image) =>
            `<img class="masonry-item" src="${esc(rewriteSrc(image.src))}"` +
            ` alt="${esc(image.alt)}" loading="lazy">`,
        )
        .join('');
      return (
        `<div class="masonry masonry-cols-${component.columns}"` +
        ` style="--masonry-radius: var(--radius-${component.radius})">${images}</div>`
      );
    }

    case 'flipCard':
      return (
        `<article class="flip-card" tabindex="0"` +
        ` aria-label="${esc(component.frontTitle)}. Gira para ver la descripción.">` +
        `<div class="flip-inner">` +
        `<div class="flip-face flip-front">` +
        `${component.frontIcon ? `<span class="flip-icon" aria-hidden="true">${esc(component.frontIcon)}</span>` : ''}` +
        `<h3 class="flip-title">${esc(component.frontTitle)}</h3></div>` +
        `<div class="flip-face flip-back">` +
        `${component.backLabel ? `<span class="flip-back-label">${esc(component.backLabel)}</span>` : ''}` +
        `<p class="flip-back-text">${esc(component.backText)}</p></div>` +
        `</div></article>`
      );

    case 'tabs': {
      // Radios nativos + CSS: sin JavaScript y con navegación por teclado.
      const inputs = component.items
        .map(
          (_, index) =>
            `<input type="radio" name="${esc(component.id)}-tabs"` +
            ` id="${esc(component.id)}-tab-${index}"${index === 0 ? ' checked' : ''}` +
            ` class="dsg-tab-radio">`,
        )
        .join('');
      const labels = component.items
        .map(
          (item, index) =>
            `<label for="${esc(component.id)}-tab-${index}" class="dsg-tab-label">` +
            `${esc(item.label)}</label>`,
        )
        .join('');
      const panels = component.items
        .map(
          (item) =>
            `<div class="dsg-tab-panel">` +
            `${item.title ? `<h3 class="dsg-tab-title">${esc(item.title)}</h3>` : ''}` +
            `<p class="dsg-tab-text">${esc(item.text)}</p></div>`,
        )
        .join('');
      return (
        `<div class="dsg-tabs">${inputs}` +
        `<div class="dsg-tab-list">${labels}</div>` +
        `<div class="dsg-tab-panels">${panels}</div></div>`
      );
    }

    case 'hoverRevealCard': {
      const title = component.href
        ? `<a href="${esc(rewriteHref(component.href, files))}">${esc(component.title)}</a>`
        : esc(component.title);
      return (
        `<article class="reveal-card" tabindex="0">` +
        `<span class="reveal-media ratio-${component.ratio.replace(':', 'x')}">` +
        `<img src="${esc(rewriteSrc(component.image))}" alt="${esc(component.alt)}" loading="lazy"></span>` +
        `<div class="reveal-overlay"><h3 class="reveal-title">${title}</h3>` +
        `<p class="reveal-text">${esc(component.text)}</p></div></article>`
      );
    }

    case 'breadcrumbs': {
      const items = component.items
        .map((item, index) => {
          const current = index === component.items.length - 1;
          const inner = current
            ? `<span class="crumb-current" aria-current="page">${esc(item.label)}</span>`
            : `<a class="crumb-link" href="${esc(rewriteHref(item.href, files))}">${esc(item.label)}</a>`;
          const sep = current ? '' : '<span class="crumb-sep" aria-hidden="true">›</span>';
          return `<li class="crumb-item">${inner}${sep}</li>`;
        })
        .join('');
      return `<nav class="breadcrumbs" aria-label="Miga de pan"><ol class="crumb-list">${items}</ol></nav>`;
    }

    case 'cardCarousel':
      // Sin JavaScript: las tarjetas se apilan (como el carrusel de imágenes).
      return `<div class="card-carousel">${component.items
        .map((child) => `<div class="card-carousel-slide">${componentHtml(child, files)}</div>`)
        .join('')}</div>`;

    case 'searchBar':
      return (
        `<form class="dsg-search" role="search" method="get"` +
        ` action="${esc(rewriteHref(component.action, files))}">` +
        `<label class="dsg-search-label" for="${esc(component.id)}-q">${esc(component.placeholder)}</label>` +
        `<span class="dsg-search-row">` +
        `<input id="${esc(component.id)}-q" class="dsg-search-input" type="search" name="q"` +
        ` placeholder="${esc(component.placeholder)}">` +
        `<button class="dsg-search-button" type="submit">${esc(component.buttonText)}</button>` +
        `</span></form>`
      );

    case 'comparisonTable': {
      const headCells = component.plans
        .map(
          (plan) =>
            `<th scope="col" class="compare-plan${plan.highlight ? ' is-highlight' : ''}">` +
            `<span class="compare-plan-name">${esc(plan.name)}</span>` +
            (plan.price ? `<span class="compare-plan-price">${esc(plan.price)}</span>` : '') +
            `</th>`,
        )
        .join('');
      const rows = component.features
        .map((feature) => {
          const cells = component.plans
            .map((plan, index) => {
              const value = feature.values[index] ?? '—';
              const tone = value === '✓' ? ' is-yes' : value === '✗' ? ' is-no' : '';
              const highlight = plan.highlight ? ' is-highlight' : '';
              return `<td class="compare-cell${highlight}${tone}">${esc(value)}</td>`;
            })
            .join('');
          return `<tr><th scope="row" class="compare-feature">${esc(feature.label)}</th>${cells}</tr>`;
        })
        .join('');
      return (
        `<div class="compare-scroll"><table class="compare">` +
        `<caption class="sr-only">Comparativa de planes</caption>` +
        `<thead><tr><th scope="col" class="compare-feature">` +
        `<span class="sr-only">Función</span></th>${headCells}</tr></thead>` +
        `<tbody>${rows}</tbody></table></div>`
      );
    }

    case 'tiltCard': {
      const img = component.image
        ? `<img class="tilt-image" src="${esc(rewriteSrc(component.image))}"` +
          ` alt="${esc(component.alt)}" loading="lazy">`
        : '';
      const inner =
        img +
        `<h3 class="tilt-title">${esc(component.title)}</h3>` +
        `<p class="tilt-text">${esc(component.text)}</p>`;
      // Sin JS no hay --tilt-*: la tarjeta sale plana (el giro es de React).
      if (component.href) {
        return `<a class="card tilt-card" href="${esc(rewriteHref(component.href, files))}">${inner}</a>`;
      }
      return `<article class="card tilt-card">${inner}</article>`;
    }

    case 'kicker':
      return `<span class="kicker kicker-${component.tone}">${esc(component.text)}</span>`;

    case 'collage': {
      const pieces = component.images
        .map(
          (image, index) =>
            `<figure class="collage-piece piece-${index + 1}"` +
            ` style="--rot:${image.rotation}deg;--depth:${image.depth}">` +
            `<img src="${esc(rewriteSrc(image.src))}" alt="${esc(image.alt)}" loading="lazy">` +
            `</figure>`,
        )
        .join('');
      // Sin JS no hay --pointer-*: las piezas quedan en sus posiciones.
      return `<div class="collage">${pieces}</div>`;
    }

    case 'frameSequence': {
      const imgs = component.frames
        .map(
          (frame, i) =>
            `<img class="seq-frame${i === 0 ? ' seq-current' : ''}"` +
            ` src="${esc(rewriteSrc(frame.src))}" alt=""` +
            ` loading="${i === 0 ? 'eager' : 'lazy'}">`,
        )
        .join('');
      // Sin JS no hay scrub: se queda en el primer fotograma (con controls
      // el visitante puede reproducirlo a mano si tiene controls encendidos).
      return (
        `<div class="seq" style="height:${component.scrollLength * 100}vh">` +
        `<div class="seq-stage">${imgs}` +
        `${component.label ? `<figcaption>${esc(component.label)}</figcaption>` : ''}</div></div>`
      );
    }

    case 'spiralGallery': {
      const total = component.images.length;
      const pieces = component.images
        .map((image, index) => {
          const t = total <= 1 ? 0 : index / (total - 1);
          const radius = 8 + t * 30;
          const angleDeg = -150 + t * 300;
          const angle = (angleDeg * Math.PI) / 180;
          const left = (50 + radius * Math.cos(angle)).toFixed(2);
          const top = (50 + radius * Math.sin(angle)).toFixed(2);
          const rot = (angleDeg + 90).toFixed(1);
          const depth = (0.25 + t * 0.75).toFixed(2);
          return (
            `<figure class="spiral-piece" style="left:${left}%;top:${top}%;` +
            `--rot:${rot}deg;--depth:${depth}">` +
            `<img src="${esc(rewriteSrc(image.src))}" alt="${esc(image.alt)}" loading="lazy">` +
            `</figure>`
          );
        })
        .join('');
      return `<div class="spiral">${pieces}</div>`;
    }

    case 'mediaRibbon': {
      const duration = `${Math.round(28 / Math.min(Math.max(component.speed, 0.2), 2))}s`;
      const cells = [...component.items, ...component.items]
        .map((item, index) => {
          const duplicate = index >= component.items.length;
          if (item.video) {
            return (
              `<video class="ribbon-item" src="${esc(rewriteSrc(item.src))}" muted loop autoplay` +
              ` playsinline${duplicate ? ' aria-hidden="true"' : ''}></video>`
            );
          }
          return (
            `<img class="ribbon-item" src="${esc(rewriteSrc(item.src))}"` +
            ` alt="${duplicate ? '' : esc(item.alt)}" loading="lazy">`
          );
        })
        .join('');
      return `<div class="ribbon" style="--ribbon-duration:${duration}"><div class="ribbon-track">${cells}</div></div>`;
    }

    case 'particlePortrait':
      // Sin JS no hay partículas: la imagen normal.
      return (
        `<figure class="portrait">` +
        `<img src="${esc(rewriteSrc(component.src))}" alt="${esc(component.alt)}" loading="lazy">` +
        `</figure>`
      );

    case 'hoverPreview': {
      const rows = component.items
        .map(
          (item) =>
            `<a class="hp-row" href="${esc(rewriteHref(item.href, files))}">` +
            `<img class="hp-thumb" src="${esc(rewriteSrc(item.image))}" alt="" loading="lazy">` +
            `<span class="hp-label">${esc(item.label)}</span>` +
            `${item.hint ? `<span class="hp-hint">${esc(item.hint)}</span>` : ''}</a>`,
        )
        .join('');
      // Sin JS no hay flotante: miniatura en línea por fila.
      return `<div class="hover-preview">${rows}</div>`;
    }
  }
}

function columnHtml(column: ColumnSpec, files: Map<string, string>): string {
  const classes = ['dsg-col', `col-span-${column.span}`];
  for (const breakpoint of column.hideOn) classes.push(`hide-${breakpoint}`);

  const style = [`align-self: ${column.verticalAlign}`];
  const alignItems =
    column.contentAlign === 'start'
      ? 'flex-start'
      : column.contentAlign === 'end'
        ? 'flex-end'
        : column.contentAlign === 'center'
          ? 'center'
          : 'stretch';
  style.push(`align-items: ${alignItems}`);

  const content = column.components.map((component) => componentHtml(component, files)).join('');
  return `<div class="${classes.join(' ')}"${styleAttr(style)}>${content}</div>`;
}

function rowHtml(row: RowSpec, files: Map<string, string>): string {
  const style = row.gapPx ? [`gap: ${row.gapPx}px`] : [];
  // `stackBelow` vive en la FILA: decide si sus columnas se apilan abajo.
  const stack = row.stackBelow === 'never' ? '' : ` stack-${row.stackBelow}`;
  const columns = row.columns.map((column) => columnHtml(column, files)).join('');
  return `<div class="dsg-row${stack}"${styleAttr(style)}>${columns}</div>`;
}

export function sectionHtml(section: SectionSpec, files: Map<string, string>): string {
  const styles = backgroundCss(section.background);
  const vertical = section.padding?.topBottomPx;
  const horizontal = section.padding?.leftRightPx;
  styles.push(`padding-block: ${vertical == null ? 'var(--space-section-y)' : `${vertical}px`}`);
  styles.push(
    `padding-inline: ${horizontal == null ? 'var(--space-section-x)' : `${horizontal}px`}`,
  );

  const containerClass =
    section.width === 'full' ? 'dsg-container dsg-container--full' : 'dsg-container';
  const rows = section.rows.map((row) => rowHtml(row, files)).join('');
  const layer = overlayHtml(
    section.background?.type === 'image' ? section.background.overlay : undefined,
  );
  const lighting =
    section.lighting && section.lighting !== 'none' ? ` data-lighting="${section.lighting}"` : '';
  return (
    `<section class="dsg-section"${styleAttr(styles)}${lighting}>` +
    `<div class="${containerClass}">${rows}</div>${layer}</section>`
  );
}

export function headerHtml(header: HeaderSpec, files: Map<string, string>): string {
  const style = header.backgroundColor ? [`background: ${header.backgroundColor}`] : [];
  const linkStyle = header.linkColor ? ` style="color: ${header.linkColor}"` : '';
  const brandStyle = header.brandColor ? ` style="color: ${header.brandColor}"` : '';

  // Hover de los enlaces del menú (espejo de Header.tsx: data-hover + vars).
  const itemHover =
    header.itemAnimation && header.itemAnimation.type !== 'none' ? header.itemAnimation : undefined;
  const hoverVars = itemHover
    ? `--hover-duration: ${itemHover.durationMs ?? 200}ms; --hover-easing: ${itemHover.easing ?? 'ease'}; --hover-intensity: ${itemHover.intensity ?? 0.5}; `
    : '';
  const navLinkStyle = [hoverVars.trimEnd(), header.linkColor ? `color: ${header.linkColor}` : '']
    .filter(Boolean)
    .join('; ');
  const navLinkAttrs = `${navLinkStyle ? ` style="${navLinkStyle}"` : ''}${
    itemHover ? ` data-hover="${itemHover.type}"` : ''
  }`;

  const items = header.items
    .map((item) => {
      const href = esc(rewriteHref(item.href, files));
      if (item.children.length > 0) {
        const children = item.children
          .map(
            (child) =>
              `<li><a href="${esc(rewriteHref(child.href, files))}">${esc(child.label)}` +
              `${child.badge ? `<span class="nav-badge">${esc(child.badge)}</span>` : ''}</a></li>`,
          )
          .join('');
        return (
          `<li class="nav-item"><details class="nav-sub"><summary>` +
          `<a href="${href}"${navLinkAttrs}>${esc(item.label)}</a></summary>` +
          `<ul class="nav-sublist">${children}</ul></details></li>`
        );
      }
      // Los hijos despliegan su badge dentro del submenú: el item padre no tiene.
      return `<li class="nav-item"><a class="nav-link" href="${href}"${navLinkAttrs}>${esc(item.label)}</a></li>`;
    })
    .join('');

  const brand = header.brand.logoUrl
    ? `<img src="${esc(rewriteSrc(header.brand.logoUrl))}" alt="${esc(header.brand.name)}">`
    : esc(header.brand.name);
  const cta = header.cta
    ? `<span class="header-cta"${linkStyle}>${buttonHtml(header.cta, files)}</span>`
    : '';
  const stickyClass = header.sticky ? '' : ' is-static';

  return (
    `<header class="site-header${stickyClass}"${styleAttr(style)}>` +
    `<div class="site-inner">` +
    `<a class="brand" href="${esc(rewriteHref(header.brand.href, files))}"${brandStyle}>${brand}</a>` +
    `<nav class="site-nav" aria-label="Principal"><ul class="nav-list">${items}</ul></nav>${cta}` +
    `</div></header>`
  );
}

export function footerHtml(footer: FooterSpec, files: Map<string, string>): string {
  const styles = backgroundCss(footer.background);
  // Hover de los enlaces (espejo de Footer.tsx: data-hover con el tipo
  // propio o el fallback del grupo; vars solo si hay itemAnimation).
  const itemHover =
    footer.itemAnimation && footer.itemAnimation.type !== 'none' ? footer.itemAnimation : undefined;
  const hoverVars = itemHover
    ? `--hover-duration: ${itemHover.durationMs ?? 200}ms; --hover-easing: ${itemHover.easing ?? 'ease'}; --hover-intensity: ${itemHover.intensity ?? 0.5}; `
    : '';
  const hoverAttr = (fallback: string): string =>
    ` data-hover="${itemHover ? itemHover.type : fallback}"`;
  const hoverStyle = (extra?: string): string => {
    const parts = [hoverVars.trimEnd(), extra].filter(Boolean);
    return parts.length ? ` style="${parts.join('; ')}"` : '';
  };
  const layoutClass =
    footer.layout === 'centered'
      ? ' site-footer--centered'
      : footer.layout === 'minimal'
        ? ' site-footer--minimal'
        : '';

  // Con UNA fila se respeta `columnsPerRow`; con varias, cada fila es su
  // propio grid (auto-fit) y se apilan verticalmente.
  const singleRow = footer.rows.length === 1;
  const grids = footer.rows
    .map((row) => {
      const gridStyle: string[] = [];
      if (singleRow && footer.columnsPerRow !== 'auto') {
        gridStyle.push(`grid-template-columns: repeat(${footer.columnsPerRow}, minmax(0, 1fr))`);
      }
      const columns = row.columns
        .map((column) => {
          const titleStyle = footer.titleColor ? ` style="color: ${footer.titleColor}"` : '';
          const links = column.links
            .map(
              (link) =>
                `<li><a href="${esc(rewriteHref(link.href, files))}"` +
                `${hoverStyle(footer.linkColor ? `color: ${footer.linkColor}` : '')}` +
                `${hoverAttr('underline')}>${esc(link.label)}</a></li>`,
            )
            .join('');
          return (
            `<div class="footer-col" style="text-align: ${column.contentAlign}">` +
            `<h3${titleStyle}>${esc(column.title)}</h3><ul class="footer-links">${links}</ul></div>`
          );
        })
        .join('');
      return `<div class="footer-grid"${styleAttr(gridStyle)}>${columns}</div>`;
    })
    .join('');

  const social = footer.social.length
    ? `<ul class="social-list">${footer.social
        .map(
          (link) =>
            `<li><a href="${esc(rewriteHref(link.href, files))}" rel="noopener noreferrer"` +
            `${hoverStyle()}${hoverAttr('scale')}>` +
            `${esc(link.platform)}</a></li>`,
        )
        .join('')}</ul>`
    : '';

  const newsletter = footer.newsletter
    ? `<form class="newsletter" method="get" action="">` +
      `<label class="sr-only" for="newsletter-email">Email</label>` +
      `<input class="dsg-input" id="newsletter-email" type="email" name="email" placeholder="tu@email.com" required>` +
      `<button class="btn btn-solid" type="submit">Suscribirme</button></form>`
    : '';

  const brandText = footer.brandText ? `<p class="footer-brand">${esc(footer.brandText)}</p>` : '';
  const copyright = footer.copyright ? `<p class="copyright">${esc(footer.copyright)}</p>` : '';

  const legal = footer.legal.length
    ? `<nav class="footer-legal" aria-label="Legal">${footer.legal
        .map(
          (link) =>
            `<a href="${esc(rewriteHref(link.href, files))}"${hoverStyle()}${hoverAttr('underline')}>` +
            `${esc(link.label)}</a>`,
        )
        .join('')}</nav>`
    : '';

  return (
    `<footer class="site-footer${layoutClass}"${styleAttr(styles)}>` +
    `<div class="footer-inner">${grids}` +
    `${brandText}${social}${newsletter}${legal}${copyright}</div></footer>`
  );
}

function pageHtml(design: DesignSpec, page: PageSpec | null, files: Map<string, string>): string {
  const sections = (page ? page.sections : design.sections)
    .map((section) => sectionHtml(section, files))
    .join('\n');
  const title = page ? `${page.name} · ${design.meta.name}` : design.meta.name;
  const description = design.meta.description
    ? `\n  <meta name="description" content="${esc(design.meta.description)}">`
    : '';

  return `<!doctype html>
<html lang="${esc(design.meta.lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>${description}
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <a class="skip-link" href="#contenido">Saltar al contenido</a>
  ${headerHtml(design.header, files)}
  <main id="contenido">
${sections}
  </main>
  ${footerHtml(design.footer, files)}
</body>
</html>
`;
}

function notFoundHtml(design: DesignSpec, files: Map<string, string>): string {
  return `<!doctype html>
<html lang="${esc(design.meta.lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Página no encontrada · ${esc(design.meta.name)}</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main id="contenido" class="not-found">
    <h1>Página no encontrada</h1>
    <p>La página que buscas no existe o ha cambiado de dirección.</p>
    <p><a class="btn btn-solid" href="${esc(rewriteHref('/', files))}">Volver al inicio</a></p>
  </main>
</body>
</html>
`;
}

/** Tokens del tema + base de estilos del HTML plano. */
export function stylesCss(design: DesignSpec): string {
  const tokens = Object.entries(flattenTokens(design.theme))
    .map(([name, value]) => `  --${name}: ${String(value).replace(/[;{}]/g, '')};`)
    .join('\n');

  return `/* Tokens del tema (generado desde el diseño "${esc(design.meta.name)}"). */
:root {
${tokens}
}

/* ── Base ─────────────────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: var(--font-body);
  font-size: var(--text-base);
  line-height: 1.6;
  color: var(--color-text);
  background: var(--color-background);
  -webkit-font-smoothing: antialiased;
}
img { max-width: 100%; display: block; }
a { color: var(--color-primary-text); }
h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-heading);
  font-weight: var(--weight-heading);
  line-height: 1.2;
  margin: 0 0 var(--space-sm);
}
p { margin: 0 0 var(--space-sm); }
:focus-visible { outline: 3px solid var(--color-accent); outline-offset: 2px; }
.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
.skip-link {
  position: absolute; left: -9999px; top: 0; z-index: 100;
  background: var(--color-surface); color: var(--color-text);
  padding: 0.5rem 1rem; border-radius: 0 0 var(--radius-sm) 0;
}
.skip-link:focus { left: 0; }
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { animation: none !important; transition: none !important; }
}

/* ── Layout: sección → contenedor → fila (12) → columna ───────────── */
.dsg-section { position: relative; isolation: isolate; }
.dsg-container {
  position: relative; z-index: 1;
  max-width: var(--container-max); margin-inline: auto;
  padding-inline: var(--space-section-x);
}
.dsg-container--full { max-width: none; }
.dsg-row { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--space-md); }
.dsg-col { display: flex; flex-direction: column; gap: var(--space-md); min-width: 0; }
.col-span-1 { grid-column: span 1; }
.col-span-2 { grid-column: span 2; }
.col-span-3 { grid-column: span 3; }
.col-span-4 { grid-column: span 4; }
.col-span-5 { grid-column: span 5; }
.col-span-6 { grid-column: span 6; }
.col-span-7 { grid-column: span 7; }
.col-span-8 { grid-column: span 8; }
.col-span-9 { grid-column: span 9; }
.col-span-10 { grid-column: span 10; }
.col-span-11 { grid-column: span 11; }
.col-span-12 { grid-column: span 12; }
@media (max-width: 900px) {
  .stack-tablet > .dsg-col, .stack-mobile > .dsg-col { grid-column: 1 / -1; }
  .hide-tablet { display: none; }
}
@media (max-width: 600px) {
  .hide-mobile { display: none; }
}

/* ── Texto ────────────────────────────────────────────────────────── */
.align-center { text-align: center; }
.align-right { text-align: right; }
.tone-primary { color: var(--color-primary-text); }
.tone-muted { color: var(--color-text-muted); }
.tone-inverse { color: var(--color-on-primary); }
.dsg-heading { margin: 0 0 var(--space-sm); }
.dsg-text { margin: 0; }
.h-display { font-size: var(--text-display); line-height: 1.05; }
.h-xl { font-size: var(--text-h1); }
.h-lg { font-size: var(--text-h2); }
.h-md { font-size: var(--text-h3); }
.h-sm { font-size: var(--text-h4); }

/* ── Botones ──────────────────────────────────────────────────────── */
.btn {
  display: inline-flex; align-items: center; gap: 0.5rem;
  padding: 0.6rem 1.2rem; font: inherit; font-weight: 600;
  text-decoration: none; border: 2px solid transparent;
  border-radius: var(--radius-md); cursor: pointer;
  transition: filter 0.15s ease, background 0.15s ease;
}
.btn:hover { filter: brightness(0.94); }
.btn-solid { background: var(--btn-color, var(--color-primary)); color: var(--btn-on, var(--color-on-primary)); }
.btn-outline { background: transparent; color: var(--btn-on, var(--color-primary-text)); border-color: currentColor; }
.btn-ghost { background: transparent; color: var(--btn-on, var(--color-primary-text)); }
.btn-ghost:hover { background: color-mix(in srgb, var(--color-primary) 12%, transparent); }
.btn-soft { background: color-mix(in srgb, var(--btn-color, var(--color-primary)) 18%, transparent); color: var(--btn-on, var(--color-primary-text)); }
.btn-gradient { background: linear-gradient(135deg, var(--color-primary), var(--color-accent)); color: var(--color-on-primary); }
.btn-glass {
  background: color-mix(in srgb, var(--color-surface) 55%, transparent);
  backdrop-filter: blur(8px); color: var(--btn-on, var(--color-text));
  border-color: color-mix(in srgb, var(--color-text) 25%, transparent);
}
.btn-neon {
  background: transparent; border-color: var(--color-accent); color: var(--color-accent);
  box-shadow: 0 0 10px color-mix(in srgb, var(--color-accent) 60%, transparent);
}
.btn-brutal {
  background: var(--color-surface); color: var(--btn-on, var(--color-text));
  border-color: currentColor; box-shadow: 4px 4px 0 currentColor;
}
.btn-sm { padding: 0.35rem 0.8rem; font-size: 0.85rem; }
.btn-lg { padding: 0.85rem 1.7rem; font-size: 1.05rem; }
.btn-theme { border-radius: var(--radius-md); }
.btn-rect { border-radius: 0; }
.btn-rounded { border-radius: var(--radius-lg); }
.btn-pill { border-radius: var(--radius-pill); }
.btn-circle { border-radius: 50%; aspect-ratio: 1; width: 2.75rem; padding: 0; justify-content: center; }
.btn-tag { border-radius: var(--radius-pill) 0 0 var(--radius-pill); }
.btn-bubble { border-radius: var(--radius-lg) var(--radius-lg) var(--radius-lg) 4px; }
.btn-group { display: flex; flex-wrap: wrap; gap: var(--space-sm); align-items: center; }

/* ── Badges y chips ───────────────────────────────────────────────── */
.badge {
  display: inline-block; padding: 0.15rem 0.7rem; font-size: 0.8rem;
  font-weight: 700; border-radius: var(--radius-pill);
}
.badge-primary { background: var(--color-primary); color: var(--color-on-primary); }
.badge-secondary { background: var(--color-secondary); color: var(--color-on-secondary); }
.badge-accent { background: var(--color-accent); color: var(--color-on-accent); }
.badge-neutral { background: color-mix(in srgb, var(--color-text) 12%, transparent); color: var(--color-text); }

/* ── Imágenes ─────────────────────────────────────────────────────── */
.dsg-img { position: relative; overflow: hidden; }
.dsg-img img { width: 100%; height: 100%; object-fit: cover; }
.ratio-auto img { height: auto; }
.ratio-1x1 { aspect-ratio: 1 / 1; }
.ratio-4x3 { aspect-ratio: 4 / 3; }
.ratio-16x9 { aspect-ratio: 16 / 9; }
.ratio-3x4 { aspect-ratio: 3 / 4; }
.ratio-21x9 { aspect-ratio: 21 / 9; }
.dsg-overlay { position: absolute; inset: 0; pointer-events: none; }

/* ── Cards ────────────────────────────────────────────────────────── */
.card {
  display: flex; flex-direction: column; gap: var(--space-xs);
  background: var(--color-surface); padding: var(--space-lg);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: var(--radius-lg); box-shadow: var(--shadow-sm);
}
.card-title { margin: 0; font-size: var(--text-h4); }
.card-text { margin: 0; color: var(--color-text-muted); }
.card-icon { font-size: 1.6rem; line-height: 1; }
.feature-list { display: grid; gap: var(--space-md); }
.pricing { align-items: center; text-align: center; }
.pricing--highlight { border-color: var(--color-primary); box-shadow: var(--shadow-lg); }
.pricing-plan { margin: 0; font-size: var(--text-h4); }
.pricing-amount { font-size: var(--text-h1); font-weight: var(--weight-heading); color: var(--color-primary-text); }
.pricing-period { color: var(--color-text-muted); font-size: var(--text-small); }
.pricing-features {
  list-style: none; margin: var(--space-sm) 0; padding: 0;
  display: flex; flex-direction: column; gap: 0.4rem; color: var(--color-text-muted);
}
.pricing-features li::before { content: "✓ "; color: var(--color-success); }
.compare-scroll { overflow-x: auto; }
.compare { width: 100%; min-width: 34rem; border-collapse: collapse; }
.compare th, .compare td { padding: 0.7rem var(--space-md); border-bottom: 1px solid color-mix(in srgb, var(--color-text) 8%, transparent); }
.compare thead th { vertical-align: bottom; text-align: center; border-bottom: 2px solid color-mix(in srgb, var(--color-text) 12%, transparent); }
.compare thead th.compare-feature { text-align: left; }
.compare-plan-name { display: block; font-family: var(--font-heading); font-weight: var(--weight-heading); }
.compare-plan-price { display: block; font-size: var(--text-small); color: var(--color-text-muted); }
.compare .is-highlight { background: color-mix(in srgb, var(--color-primary) 8%, transparent); }
.compare thead .is-highlight { border-bottom-color: var(--color-primary); }
.compare-feature { text-align: left; font-weight: 500; }
.compare-cell { text-align: center; }
.compare .is-yes { color: var(--color-success); font-weight: 700; }
.compare .is-no { color: var(--color-text-muted); opacity: 0.7; }
.tilt-card { position: relative; display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-lg); background: var(--color-surface); border: 1px solid color-mix(in srgb, var(--color-text) 8%, transparent); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); transform: perspective(900px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)); transition: transform 0.15s ease-out; }
.tilt-image { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--radius-md); }
.tilt-title { margin: 0; font-family: var(--font-heading); }
.tilt-text { margin: 0; color: var(--color-text-muted); }
.kicker { display: block; font-family: var(--font-heading); font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
.kicker-default { color: var(--color-text); }
.kicker-primary { color: var(--color-primary-text); }
.kicker-muted { color: var(--color-text-muted); }
.kicker-inverse { color: var(--color-on-primary); }
.collage { position: relative; aspect-ratio: 5 / 4; min-height: 16rem; }
.collage-piece { position: absolute; margin: 0; padding: 0.45rem 0.45rem 1.6rem; background: #fff; border-radius: 2px; box-shadow: var(--shadow-md); rotate: var(--rot, 0deg); translate: calc(var(--pointer-x, 0px) * var(--depth, 0.6)) calc(var(--pointer-y, 0px) * var(--depth, 0.6)); }
.collage-piece::before { content: ''; position: absolute; top: -0.55rem; left: 50%; width: 3.5rem; height: 1.05rem; background: color-mix(in srgb, #f6e7c1 78%, transparent); border-inline: 1px dashed color-mix(in srgb, #b9975b 45%, transparent); translate: -50% 0; rotate: -3deg; }
.collage-piece img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 1px; }
.collage .piece-1 { top: 5%; left: 4%; width: 40%; }
.collage .piece-2 { top: 26%; left: 33%; width: 37%; }
.collage .piece-3 { top: 8%; left: 64%; width: 33%; }
.collage .piece-4 { top: 55%; left: 10%; width: 35%; }
.collage .piece-5 { top: 54%; left: 55%; width: 36%; }
.seq { position: relative; }
.seq-stage { position: sticky; top: 0; height: 100vh; overflow: hidden; }
.seq-frame { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.15s linear; }
.seq-frame.seq-current { opacity: 1; }
.seq-stage figcaption { position: absolute; right: var(--space-md); bottom: var(--space-md); left: var(--space-md); margin: 0; padding: var(--space-xs) var(--space-sm); font-size: var(--text-small); color: var(--color-text); background: color-mix(in srgb, var(--color-surface) 75%, transparent); border-radius: var(--radius-sm); text-align: center; }
.spiral { position: relative; aspect-ratio: 1; max-width: 44rem; margin-inline: auto; }
.spiral-piece { position: absolute; width: 26%; margin: -13% 0 0 -13%; padding: 0.4rem 0.4rem 1.4rem; background: #fff; border-radius: var(--radius-sm); box-shadow: var(--shadow-md); rotate: var(--rot, 0deg); translate: calc(var(--pointer-x, 0px) * var(--depth, 0.5)) calc(var(--pointer-y, 0px) * var(--depth, 0.5)); transition: translate 0.15s ease-out, scale 0.2s ease; }
.spiral-piece:hover { scale: 1.06; z-index: 2; }
.spiral-piece img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 2px; }
.ribbon { overflow: hidden; width: 100%; }
.ribbon-track { display: flex; gap: var(--space-md); width: max-content; animation: ribbon-scroll var(--ribbon-duration, 28s) linear infinite; }
.ribbon:hover .ribbon-track { animation-play-state: paused; }
.ribbon-item { height: clamp(9rem, 22vw, 15rem); width: auto; flex: none; object-fit: cover; border-radius: var(--radius-md); background: var(--color-surface); }
@keyframes ribbon-scroll { to { transform: translateX(-50%); } }
.portrait { margin: 0; overflow: hidden; border-radius: var(--radius-lg); }
.portrait img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; }
.hover-preview { display: flex; flex-direction: column; gap: 0.25rem; }
.hp-row { display: flex; gap: var(--space-sm); align-items: center; padding: 0.5rem var(--space-sm); color: var(--color-text); text-decoration: none; border-bottom: 1px solid color-mix(in srgb, var(--color-text) 8%, transparent); border-radius: var(--radius-sm); }
.hp-row:hover { background: color-mix(in srgb, var(--color-primary) 8%, transparent); }
.hp-thumb { width: 3rem; height: 3rem; object-fit: cover; border-radius: var(--radius-sm); }
.hp-label { font-weight: 600; }
.hp-hint { margin-inline-start: auto; font-size: 0.8125rem; color: var(--color-text-muted); }
.testimonial blockquote { margin: 0; font-style: italic; }
.testimonial figcaption {
  display: flex; gap: 0.5rem; align-items: center;
  color: var(--color-text-muted); font-size: var(--text-small);
}
.avatar { width: 2.5rem; height: 2.5rem; border-radius: 50%; object-fit: cover; }
.rating { color: var(--color-warning); letter-spacing: 0.1em; }
.stat { display: flex; flex-direction: column; gap: 0.25rem; text-align: center; }
.stat-value { font-size: var(--text-h1); font-weight: var(--weight-heading); color: var(--color-primary-text); }
.stat-label { color: var(--color-text-muted); }
.logo-cloud {
  list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap;
  gap: var(--space-lg); align-items: center; justify-content: center;
}
.logo-cloud img { max-height: 3rem; width: auto; }
.is-gray img { filter: grayscale(1); opacity: 0.7; }

/* ── FAQ, carrusel, divisores ─────────────────────────────────────── */
.faq { display: flex; flex-direction: column; gap: var(--space-sm); }
.faq-item {
  background: var(--color-surface); padding: 0.75rem 1rem;
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}
.faq-item summary { cursor: pointer; font-weight: 600; }
.faq-item p { margin: 0.5rem 0 0; color: var(--color-text-muted); }
.carousel { display: flex; flex-direction: column; gap: var(--space-md); }
.carousel-slide { margin: 0; }
.carousel-slide figcaption { padding-top: var(--space-xs); color: var(--color-text-muted); }
.dsg-divider { border: 0; margin-block: var(--space-md); opacity: 0.35; }
.dsg-divider--wave { background: none; opacity: 1; }
.dsg-divider--wave svg { display: block; width: 100%; height: 100%; }
.spacer { display: block; }

/* ── Formularios y countdown ──────────────────────────────────────── */
.dsg-form { display: flex; flex-direction: column; gap: var(--space-sm); max-width: 36rem; }
.dsg-form label { display: flex; flex-direction: column; gap: 0.3rem; font-weight: 600; font-size: var(--text-small); }
.dsg-input, .dsg-textarea {
  font: inherit; padding: 0.6rem 0.8rem; color: var(--color-text);
  background: var(--color-surface); border: 1px solid color-mix(in srgb, var(--color-text) 25%, transparent);
  border-radius: var(--radius-sm);
}
.dsg-textarea { min-height: 7rem; resize: vertical; }
.dsg-input:focus, .dsg-textarea:focus { border-color: var(--color-primary); }
.countdown { display: flex; flex-direction: column; gap: 0.35rem; align-items: center; text-align: center; }
.countdown-label { margin: 0; color: var(--color-text-muted); }
.countdown-target { margin: 0; font-size: var(--text-h2); font-variant-numeric: tabular-nums; }
.countdown-expired { margin: 0; color: var(--color-error); font-weight: 600; }

/* ── Cabecera ─────────────────────────────────────────────────────── */
.site-header {
  position: sticky; top: 0; z-index: 40; background: var(--color-surface);
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 10%, transparent);
}
.site-header.is-static { position: static; }
.site-inner {
  display: flex; align-items: center; gap: var(--space-lg); flex-wrap: wrap;
  max-width: var(--container-max); margin-inline: auto;
  padding: 0.75rem var(--space-section-x);
}
.brand {
  display: flex; align-items: center; gap: 0.5rem; text-decoration: none;
  font-family: var(--font-heading); font-weight: var(--weight-heading);
  font-size: var(--text-h4); color: inherit;
}
.brand img { max-height: 2.4rem; width: auto; }
.site-nav { margin-left: auto; }
.nav-list {
  list-style: none; display: flex; gap: var(--space-md);
  margin: 0; padding: 0; flex-wrap: wrap; align-items: center;
}
.nav-item { position: relative; }
.nav-link {
  display: inline-block; padding: 0.4rem 0.2rem; text-decoration: none;
  font-weight: 600; color: inherit;
}
.nav-link:hover { color: var(--color-primary-text); }
.nav-sub > summary { list-style: none; cursor: pointer; }
.nav-sub > summary::-webkit-details-marker { display: none; }
.nav-sublist {
  list-style: none; margin: 0.4rem 0 0; padding: 0.5rem; position: absolute;
  left: 0; top: 100%; min-width: 11rem; z-index: 50; display: flex;
  flex-direction: column; gap: 0.35rem; background: var(--color-surface);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: var(--radius-sm); box-shadow: var(--shadow-md);
}
.nav-sublist a { text-decoration: none; color: var(--color-text); }
.nav-badge {
  margin-left: 0.35rem; padding: 0.05rem 0.4rem; font-size: 0.7rem;
  border-radius: var(--radius-pill);
  background: var(--color-accent); color: var(--color-on-accent);
}
.header-cta { display: inline-flex; }

/* ── Pie ──────────────────────────────────────────────────────────── */
.site-footer {
  margin-top: var(--space-section-y); padding-block: var(--space-xl);
  background: var(--color-surface);
  border-top: 1px solid color-mix(in srgb, var(--color-text) 10%, transparent);
}
.footer-inner {
  max-width: var(--container-max); margin-inline: auto;
  padding-inline: var(--space-section-x);
  display: flex; flex-direction: column; gap: var(--space-lg);
}
.footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: var(--space-lg); }
.footer-col h3 { margin: 0 0 var(--space-sm); font-size: var(--text-h4); }
.footer-links { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
.footer-links a { color: var(--color-text-muted); text-decoration: none; }
.footer-links a:hover { color: inherit; text-decoration: underline; }
.footer-brand { margin: 0; color: var(--color-text-muted); }
.social-list { list-style: none; display: flex; gap: var(--space-sm); margin: 0; padding: 0; }
.social-list a {
  display: inline-flex; padding: 0.4rem 0.7rem; text-decoration: none;
  color: var(--color-text); border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--color-text) 8%, transparent);
}
.newsletter { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.copyright { margin: 0; text-align: center; color: var(--color-text-muted); font-size: var(--text-small); }
.footer-legal { display: flex; flex-wrap: wrap; gap: var(--space-md, 1rem); justify-content: center; }
.footer-legal a { color: var(--color-text-muted, #6b7280); font-size: var(--text-small); text-decoration: none; }
.footer-legal a:hover { text-decoration: underline; }
.site-footer--centered { text-align: center; }
.site-footer--centered .footer-grid { justify-items: center; }
.site-footer--centered .footer-links { align-items: center; }
.site-footer--minimal { border-top: none; }
.not-found {
  min-height: 60vh; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: var(--space-sm);
  text-align: center; padding: var(--space-section-x);
}

/* ── Primitivas del catálogo ──────────────────────────────────────── */
.progress { display: flex; flex-direction: column; gap: 0.4rem; width: 100%; }
.progress-head {
  display: flex; justify-content: space-between; gap: var(--space-sm);
  font-size: var(--text-small); font-weight: 600;
}
.progress-label { color: var(--color-text); }
.progress-value { color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
.progress-track {
  height: 0.6rem; overflow: hidden; border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--color-text) 12%, transparent);
}
.progress-fill { height: 100%; border-radius: inherit; transition: width 0.4s ease; }
.progress-primary .progress-fill { background: var(--color-primary); }
.progress-success .progress-fill { background: var(--color-success); }
.progress-warning .progress-fill { background: var(--color-warning); }
.progress-error .progress-fill { background: var(--color-error); }

.callout {
  display: flex; gap: var(--space-sm); padding: var(--space-md) var(--space-lg);
  border-left: 4px solid transparent; border-radius: var(--radius-md);
}
.callout-icon { line-height: 1.5; }
.callout-body { display: flex; flex-direction: column; gap: 0.2rem; min-width: 0; }
.callout-title { margin: 0; font-weight: 700; }
.callout-text { margin: 0; }
.callout-info { background: color-mix(in srgb, var(--color-primary) 10%, transparent); border-left-color: var(--color-primary); }
.callout-success { background: color-mix(in srgb, var(--color-success) 12%, transparent); border-left-color: var(--color-success); }
.callout-warning { background: color-mix(in srgb, var(--color-warning) 14%, transparent); border-left-color: var(--color-warning); }
.callout-error { background: color-mix(in srgb, var(--color-error) 12%, transparent); border-left-color: var(--color-error); }

.rating { display: inline-flex; align-items: center; gap: var(--space-sm); }
.rating-stars { color: var(--color-warning); letter-spacing: 0.08em; }
.rating-label { color: var(--color-text-muted); font-size: var(--text-small); }

.dsg-figure { margin: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
.dsg-figure figcaption { color: var(--color-text-muted); font-size: var(--text-small); text-align: center; }

.product-card { padding: 0; overflow: hidden; }
.product-media { position: relative; display: block; aspect-ratio: 4 / 3; }
.product-media img { width: 100%; height: 100%; object-fit: cover; }
.product-badge {
  position: absolute; top: var(--space-sm); left: var(--space-sm);
  padding: 0.15rem 0.6rem; font-size: 0.75rem; font-weight: 700;
  color: var(--color-on-accent); background: var(--color-accent);
  border-radius: var(--radius-pill);
}
.product-body { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); }
.product-name { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); color: inherit; text-decoration: none; }
.product-name:hover { color: var(--color-primary-text); text-decoration: underline; }
.product-price { margin: 0; font-size: var(--text-h3); font-weight: var(--weight-heading); color: var(--color-primary-text); }

.member-card { display: flex; flex-direction: column; align-items: center; gap: var(--space-xs); padding: var(--space-lg); text-align: center; }
.member-avatar { width: 6rem; height: 6rem; object-fit: cover; border-radius: 50%; border: 3px solid var(--color-primary); }
.member-name { margin: var(--space-xs) 0 0; font-size: var(--text-h4); }
.member-role { margin: 0; color: var(--color-text-muted); font-size: var(--text-small); }
.member-social { list-style: none; display: flex; gap: var(--space-sm); margin: var(--space-xs) 0 0; padding: 0; }
.member-social a {
  display: inline-flex; padding: 0.4rem 0.7rem; text-decoration: none;
  color: var(--color-text); font-size: var(--text-small);
  background: color-mix(in srgb, var(--color-text) 8%, transparent);
  border-radius: var(--radius-pill);
}
.member-social a:hover { color: var(--color-on-primary); background: var(--color-primary); }

.post-media { display: block; aspect-ratio: 16 / 9; }
.post-media img { width: 100%; height: 100%; object-fit: cover; }
.post-body { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); }
.post-date { color: var(--color-text-muted); font-size: var(--text-small); text-transform: uppercase; letter-spacing: 0.06em; }
.post-title { margin: 0; font-size: var(--text-h4); }
.post-title a { color: inherit; text-decoration: none; }
.post-title a:hover { color: var(--color-primary-text); text-decoration: underline; }
.post-excerpt { margin: 0; color: var(--color-text-muted); }

.marquee { width: 100%; overflow: hidden; }
.marquee-track { display: flex; width: max-content; animation: marquee-scroll var(--marquee-duration, 20s) linear infinite; }
.marquee-item {
  padding-right: var(--space-xxl); font-family: var(--font-heading);
  font-weight: var(--weight-heading); font-size: var(--text-h3); white-space: nowrap;
}
@keyframes marquee-scroll {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.avatar { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; text-align: center; }
.avatar img { object-fit: cover; border-radius: 50%; border: 3px solid var(--color-primary); }
.avatar-sm img { width: 3rem; height: 3rem; }
.avatar-md img { width: 5rem; height: 5rem; }
.avatar-lg img { width: 7.5rem; height: 7.5rem; }
.avatar-name { font-family: var(--font-heading); font-weight: var(--weight-heading); }
.avatar-role { color: var(--color-text-muted); font-size: var(--text-small); }

.image-card { padding: 0; overflow: hidden; }
.image-card-media { position: relative; display: block; }
.image-card-media img { width: 100%; height: 100%; object-fit: cover; }
.image-card-badge {
  position: absolute; top: var(--space-sm); left: var(--space-sm);
  padding: 0.15rem 0.6rem; font-size: 0.75rem; font-weight: 700;
  color: var(--color-on-accent); background: var(--color-accent);
  border-radius: var(--radius-pill);
}
.image-card-body { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); }
.image-card-title { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); }
.image-card-title a { color: inherit; text-decoration: none; }
.image-card-title a:hover { color: var(--color-primary-text); text-decoration: underline; }
.image-card-text { margin: 0; color: var(--color-text-muted); }

.steps {
  list-style: none; display: grid; margin: 0; padding: 0;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: var(--space-lg);
}
.step { display: flex; flex-direction: column; gap: var(--space-sm); }
.step-num {
  display: inline-flex; align-items: center; justify-content: center;
  width: 2.4rem; height: 2.4rem; font-family: var(--font-heading);
  font-weight: var(--weight-heading); color: var(--color-on-primary);
  background: var(--color-primary); border-radius: 50%;
}
.step-body { display: flex; flex-direction: column; gap: 0.25rem; }
.step-title { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); }
.step-text { margin: 0; color: var(--color-text-muted); }

.dsg-video { margin: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
.video-player { width: 100%; aspect-ratio: 16 / 9; background: #000; border-radius: var(--radius-lg); }
.dsg-video figcaption { color: var(--color-text-muted); font-size: var(--text-small); text-align: center; }

.masonry { width: 100%; }
.masonry-cols-2 { columns: 2; column-gap: var(--space-md); }
.masonry-cols-3 { columns: 3; column-gap: var(--space-md); }
.masonry-cols-4 { columns: 4; column-gap: var(--space-sm); }
.masonry-item {
  display: block; width: 100%; margin-bottom: var(--space-md);
  border-radius: var(--masonry-radius, var(--radius-md)); break-inside: avoid;
}

.flip-card { perspective: 900px; cursor: pointer; }
.flip-inner {
  position: relative; min-height: 12rem; transform-style: preserve-3d;
  transition: transform 0.6s ease;
}
.flip-card:hover .flip-inner,
.flip-card:focus .flip-inner { transform: rotateY(180deg); }
.flip-face {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: var(--space-sm);
  padding: var(--space-lg); text-align: center; border-radius: var(--radius-lg);
  backface-visibility: hidden;
}
.flip-front {
  background: var(--color-surface);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  box-shadow: var(--shadow-sm);
}
.flip-back {
  transform: rotateY(180deg); color: var(--color-on-primary);
  background: linear-gradient(135deg, var(--color-primary), var(--color-accent));
}
.flip-icon { font-size: 2rem; line-height: 1; }
.flip-title { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); }
.flip-back-label {
  font-size: var(--text-small); font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.06em; opacity: 0.85;
}
.flip-back-text { margin: 0; }

@media (max-width: 900px) {
  .masonry-cols-3, .masonry-cols-4 { columns: 2; }
}
@media (max-width: 600px) {
  .masonry-cols-2, .masonry-cols-3, .masonry-cols-4 { columns: 1; }
}

/* ── Pestañas (radios nativos + CSS, sin JavaScript) ──────────────────────── */
.dsg-tabs { position: relative; display: flex; flex-direction: column; gap: var(--space-md); }
.dsg-tab-radio { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.dsg-tab-list {
  display: flex; flex-wrap: wrap; gap: var(--space-sm); padding-bottom: var(--space-xs);
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 15%, transparent);
}
.dsg-tab-label {
  padding: 0.5rem 1rem; font-weight: 600; color: var(--color-text-muted);
  cursor: pointer; border-radius: var(--radius-md) var(--radius-md) 0 0;
}
.dsg-tab-label:hover {
  color: var(--color-text);
  background: color-mix(in srgb, var(--color-primary) 8%, transparent);
}
.dsg-tab-panels { display: flex; flex-direction: column; gap: var(--space-sm); }
.dsg-tab-panel { display: none; }
.dsg-tab-title { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); }
.dsg-tab-text { margin: 0; color: var(--color-text-muted); }
.dsg-tabs > input:nth-of-type(1):checked ~ .dsg-tab-panels > .dsg-tab-panel:nth-child(1),
.dsg-tabs > input:nth-of-type(2):checked ~ .dsg-tab-panels > .dsg-tab-panel:nth-child(2),
.dsg-tabs > input:nth-of-type(3):checked ~ .dsg-tab-panels > .dsg-tab-panel:nth-child(3),
.dsg-tabs > input:nth-of-type(4):checked ~ .dsg-tab-panels > .dsg-tab-panel:nth-child(4),
.dsg-tabs > input:nth-of-type(5):checked ~ .dsg-tab-panels > .dsg-tab-panel:nth-child(5) { display: block; }
.dsg-tabs > input:nth-of-type(1):checked ~ .dsg-tab-list > .dsg-tab-label:nth-child(1),
.dsg-tabs > input:nth-of-type(2):checked ~ .dsg-tab-list > .dsg-tab-label:nth-child(2),
.dsg-tabs > input:nth-of-type(3):checked ~ .dsg-tab-list > .dsg-tab-label:nth-child(3),
.dsg-tabs > input:nth-of-type(4):checked ~ .dsg-tab-list > .dsg-tab-label:nth-child(4),
.dsg-tabs > input:nth-of-type(5):checked ~ .dsg-tab-list > .dsg-tab-label:nth-child(5) {
  color: var(--color-primary-text);
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  box-shadow: inset 0 -2px 0 var(--color-primary);
}

/* ── Tarjeta con revelado ──────────────────────────────────────────────────── */
.reveal-card { position: relative; overflow: hidden; border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); }
.reveal-media { display: block; }
.reveal-media img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.reveal-card:hover .reveal-media img,
.reveal-card:focus .reveal-media img { transform: scale(1.05); }
.reveal-overlay {
  position: absolute; inset: auto 0 0; display: flex; flex-direction: column; gap: 0.3rem;
  padding: var(--space-md); color: #fff;
  background: linear-gradient(to top, rgb(0 0 0 / 85%), transparent);
  transform: translateY(100%); transition: transform 0.35s ease;
}
.reveal-card:hover .reveal-overlay,
.reveal-card:focus .reveal-overlay,
.reveal-card:focus-within .reveal-overlay { transform: translateY(0); }
@media (hover: none) { .reveal-overlay { transform: translateY(0); } }
.reveal-title { margin: 0; font-family: var(--font-heading); font-size: var(--text-h4); }
.reveal-title a { color: inherit; text-decoration: none; }
.reveal-title a:hover { text-decoration: underline; }
.reveal-text { margin: 0; font-size: var(--text-small); opacity: 0.9; }

/* ── Miga de pan ───────────────────────────────────────────────────────────── */
.breadcrumbs { font-size: var(--text-small); }
.crumb-list { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
.crumb-item { display: inline-flex; gap: 0.35rem; align-items: center; }
.crumb-link { color: var(--color-text-muted); text-decoration: none; }
.crumb-link:hover { color: var(--color-primary-text); text-decoration: underline; }
.crumb-current { font-weight: 600; color: var(--color-text); }
.crumb-sep { color: var(--color-text-muted); opacity: 0.6; }

/* ── Carrusel de tarjetas (sin JS: apilado) ───────────────────────────────── */
.card-carousel { display: flex; flex-direction: column; gap: var(--space-md); }

/* ── Buscador (GET nativo, sin JS) ────────────────────────────────────────── */
.dsg-search { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; max-width: 32rem; }
.dsg-search-label { font-size: var(--text-small); font-weight: 600; color: var(--color-text-muted); }
.dsg-search-row { display: flex; gap: 0.5rem; }
.dsg-search-input {
  flex: 1; min-width: 0; font: inherit; padding: 0.6rem 0.9rem;
  color: var(--color-text); background: var(--color-surface);
  border: 1px solid color-mix(in srgb, var(--color-text) 25%, transparent);
  border-radius: var(--radius-pill);
}
.dsg-search-input:focus { border-color: var(--color-primary); outline: 3px solid color-mix(in srgb, var(--color-primary) 35%, transparent); }
.dsg-search-button {
  font: inherit; font-weight: 600; padding: 0.6rem 1.3rem;
  color: var(--color-on-primary); background: var(--color-primary);
  border: 0; border-radius: var(--radius-pill); cursor: pointer;
}
.dsg-search-button:hover { filter: brightness(0.94); }
${visualStyleCss(design.theme.style)}
${styleBackgroundCss(design.theme.style)}
${customRadiusShadowCss(design.theme)}
${lightingCss(design.theme.lighting ?? 'none', design.theme.lightingIntensity ?? 100)}
${lightingElementsCss(design.theme.lightingIntensity ?? 100)}
`;
}

/**
 * Capa de iluminación POR ELEMENTO (secciones y botones): espejo de las
 * reglas genéricas `[data-lighting]` de global.scss. Los presets salen
 * del mismo LIGHTING_BACKGROUND que usa body::before, y la opacidad
 * global (slider "Intensidad") viaja en :root cuando difiere del100%.
 */
function lightingElementsCss(intensity: number): string {
  const opacity = Math.round(Math.min(100, Math.max(0, intensity))) / 100;
  const rootVar = opacity === 1 ? '' : `\n:root { --lighting-opacity: ${opacity}; }\n`;
  const presets = Object.entries(LIGHTING_BACKGROUND)
    .map(([key, background]) => `[data-lighting='${key}']::before { background: ${background}; }`)
    .join('\n');
  return `${rootVar}
/* ── Iluminación por elemento (secciones y botones) ───────────────── */
[data-lighting] { position: relative; }
[data-lighting]::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  border-radius: inherit;
  opacity: var(--lighting-opacity, 1);
}
${presets}
`;
}

/**
 * Fondo temático de los estilos nuevos (§77-§78): espejo de las reglas
 * `[data-style='x']` de global.scss — en el HTML plano van sobre `body`
 * (el equivalente al raíz del diseño). Solo `background-image`, para no
 * pisar el `background` de color de la base.
 */
function styleBackgroundCss(style: string): string {
  const background = STYLE_BACKGROUNDS[style];
  if (!background) return '';
  return `\n/* Fondo del estilo: ${style}. */\nbody { background-image: ${background}; }\n`;
}

/** Mismo contenido que las reglas de fondo de global.scss (mantener en paridad). */
const STYLE_BACKGROUNDS: Record<string, string> = {
  minimalism:
    'linear-gradient(180deg, transparent 55%, color-mix(in srgb, var(--color-primary) 6%, transparent))',
  maximalism:
    'repeating-linear-gradient(45deg, transparent 0 2rem, color-mix(in srgb, var(--color-text) 4%, transparent) 2rem 4rem)',
  futuristic:
    'linear-gradient(color-mix(in srgb, var(--color-primary) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-primary) 7%, transparent) 1px, transparent 1px)',
  'vector-art':
    'radial-gradient(color-mix(in srgb, var(--color-text) 10%, transparent) 1.5px, transparent 1.5px)',
  'collage-art':
    'radial-gradient(45% 35% at 12% 18%, color-mix(in srgb, var(--color-surface) 70%, transparent), transparent), radial-gradient(40% 30% at 88% 82%, color-mix(in srgb, var(--color-surface) 60%, transparent), transparent)',
  'pop-art':
    'radial-gradient(color-mix(in srgb, var(--color-accent) 14%, transparent) 2.5px, transparent 2.5px)',
  clay: 'radial-gradient(50% 40% at 20% 10%, color-mix(in srgb, var(--color-primary) 8%, transparent), transparent), radial-gradient(45% 35% at 85% 90%, color-mix(in srgb, var(--color-secondary) 8%, transparent), transparent)',
  'pixel-art':
    'linear-gradient(color-mix(in srgb, var(--color-text) 6%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-text) 6%, transparent) 1px, transparent 1px)',
  editorial:
    'linear-gradient(90deg, transparent calc(50% - 0.5px), color-mix(in srgb, var(--color-text) 8%, transparent) calc(50% - 0.5px) calc(50% + 0.5px), transparent calc(50% + 0.5px))',
  surreal:
    'radial-gradient(70% 45% at 18% 12%, color-mix(in srgb, var(--color-primary) 9%, transparent), transparent), radial-gradient(55% 45% at 85% 88%, color-mix(in srgb, var(--color-accent) 8%, transparent), transparent)',
  bohemian:
    'radial-gradient(color-mix(in srgb, var(--color-text) 12%, transparent) 1px, transparent 1px)',
  victorian:
    'repeating-linear-gradient(45deg, transparent 0 3rem, color-mix(in srgb, var(--color-text) 5%, transparent) 3rem 3.15rem), repeating-linear-gradient(-45deg, transparent 0 3rem, color-mix(in srgb, var(--color-text) 5%, transparent) 3rem 3.15rem)',
  graffiti:
    'radial-gradient(18% 14% at 22% 30%, color-mix(in srgb, var(--color-primary) 10%, transparent), transparent), radial-gradient(15% 12% at 78% 70%, color-mix(in srgb, var(--color-secondary) 10%, transparent), transparent), radial-gradient(12% 10% at 60% 20%, color-mix(in srgb, var(--color-accent) 9%, transparent), transparent)',
  aurora:
    'linear-gradient(115deg, transparent 25%, color-mix(in srgb, var(--color-primary) 10%, transparent) 42%, transparent 58%), linear-gradient(75deg, transparent 55%, color-mix(in srgb, var(--color-secondary) 9%, transparent) 70%, transparent 85%)',
  handwritten:
    'repeating-linear-gradient(0deg, transparent 0 2rem, color-mix(in srgb, var(--color-text) 7%, transparent) 2rem calc(2rem + 1px))',
  'neon-punk':
    'radial-gradient(20% 16% at 15% 20%, color-mix(in srgb, var(--color-accent) 12%, transparent), transparent), radial-gradient(color-mix(in srgb, var(--color-text) 9%, transparent) 1.5px, transparent 1.5px)',
  'ligne-claire':
    'linear-gradient(180deg, color-mix(in srgb, var(--color-primary) 7%, transparent) 0 14%, transparent 14%)',
  'graphic-noir':
    'repeating-linear-gradient(-12deg, transparent 0 5rem, color-mix(in srgb, var(--color-text) 5%, transparent) 5rem 10rem)',
  superflat:
    'radial-gradient(22% 16% at 12% 22%, color-mix(in srgb, var(--color-accent) 10%, transparent), transparent), radial-gradient(16% 12% at 82% 18%, color-mix(in srgb, var(--color-primary) 10%, transparent), transparent), radial-gradient(20% 14% at 70% 80%, color-mix(in srgb, var(--color-secondary) 10%, transparent), transparent)',
  'cartoon-modern':
    'repeating-conic-gradient(from 0deg at 50% 0%, color-mix(in srgb, var(--color-text) 5%, transparent) 0deg 10deg, transparent 10deg 20deg)',
  constructivism:
    'repeating-linear-gradient(-45deg, transparent 0 4rem, color-mix(in srgb, var(--color-accent) 8%, transparent) 4rem 6rem)',
  caricature:
    'repeating-conic-gradient(from 15deg at 82% 12%, color-mix(in srgb, var(--color-accent) 10%, transparent) 0deg 9deg, transparent 9deg 18deg)',
  anime:
    'repeating-linear-gradient(115deg, transparent 0 6rem, color-mix(in srgb, var(--color-text) 5%, transparent) 6rem 7.5rem)',
};

/**
 * Re-emisión de esquinas/sombras personalizadas DESPUÉS del preset: en el
 * HTML plano todo va en `:root` y el preset (que va después de los tokens)
 * pisaría el valor del usuario. Mismo criterio que DesignRenderer: solo si
 * difiere de los valores por defecto (si no, manda el preset).
 */
function customRadiusShadowCss(theme: DesignSpec['theme']): string {
  const { radius, shadow } = theme;
  const customRadius = (['sm', 'md', 'lg'] as const).some(
    (key) => radius[key] !== DEFAULT_RADIUS[key],
  );
  const customShadow = (['sm', 'md', 'lg'] as const).some(
    (key) => shadow[key] !== DEFAULT_SHADOW[key],
  );
  if (!customRadius && !customShadow) return '';

  const lines: string[] = [];
  if (customRadius) {
    lines.push(
      `  --radius-sm: ${radius.sm}px;`,
      `  --radius-md: ${radius.md}px;`,
      `  --radius-lg: ${radius.lg}px;`,
    );
  }
  if (customShadow) {
    lines.push(
      `  --shadow-sm: ${shadow.sm};`,
      `  --shadow-md: ${shadow.md};`,
      `  --shadow-lg: ${shadow.lg};`,
    );
  }
  return `\n/* Esquinas/sombras elegidas por el usuario: ganan al preset. */\n:root {\n${lines.join('\n')}\n}\n`;
}

/**
 * Capa de iluminación fotográfica para el HTML plano: `body` se vuelve
 * relativo y un `body::before` pinta el gradiente del preset (sin atributo,
 * porque el CSS ya sale solo para el diseño activo). `intensity` (0-100)
 * ajusta la fuerza de la capa — espejo del slider del panel.
 */
export function lightingCss(lighting: string, intensity = 100): string {
  if (lighting === 'none' || !LIGHTING_BACKGROUND[lighting]) return '';
  return `
/* ── Iluminación: ${lighting} ─────────────────────────────────────────────── */
body { position: relative; }
body::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  opacity: ${Math.round(Math.min(100, Math.max(0, intensity))) / 100};
  background: ${LIGHTING_BACKGROUND[lighting]};
}
`;
}

/** Gradientes de los34 presets de iluminación (mismo CSS que global.scss). */
const LIGHTING_BACKGROUND: Record<string, string> = {
  'high-key': 'linear-gradient(rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.05))',
  'low-key': 'radial-gradient(120% 85% at 50% 35%, transparent 35%, rgb(0 0 0 / 0.55))',
  rembrandt:
    'linear-gradient(135deg, rgb(255 236 204 / 0.32) 0%, transparent 45%), radial-gradient(38% 30% at 72% 22%, rgb(255 226 178 / 0.35), transparent 70%), linear-gradient(315deg, rgb(0 0 0 / 0.4), transparent 55%)',
  butterfly: 'radial-gradient(70% 55% at 50% 8%, rgb(255 246 230 / 0.4), transparent 70%)',
  'split-light': 'linear-gradient(90deg, rgb(255 244 224 / 0.3) 0 50%, rgb(0 0 0 / 0.5) 50% 100%)',
  'loop-light': 'linear-gradient(90deg, rgb(255 240 220 / 0.28), transparent 55%)',
  'broad-light': 'linear-gradient(rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.12))',
  'short-light':
    'linear-gradient(270deg, rgb(255 235 205 / 0.25), transparent 45%), rgb(0 0 0 / 0.22)',
  chiaroscuro:
    'radial-gradient(65% 55% at 30% 25%, rgb(255 240 210 / 0.4), transparent 55%), linear-gradient(315deg, rgb(0 0 0 / 0.6), rgb(0 0 0 / 0.15) 70%)',
  silhouette: 'radial-gradient(80% 70% at 50% 30%, transparent 30%, rgb(0 0 0 / 0.55))',
  'rim-light': 'radial-gradient(closest-side at 50% 50%, transparent 62%, rgb(255 250 235 / 0.45))',
  'hard-light':
    'linear-gradient(135deg, rgb(255 255 255 / 0.22) 0 35%, rgb(0 0 0 / 0.45) 35% 100%)',
  'soft-light': 'linear-gradient(160deg, rgb(255 255 255 / 0.18), rgb(0 0 0 / 0.22))',
  'bounce-light': 'linear-gradient(0deg, rgb(255 245 230 / 0.3), transparent 55%)',
  'top-light': 'linear-gradient(180deg, rgb(255 255 255 / 0.3), transparent 60%)',
  underlight: 'linear-gradient(0deg, rgb(210 235 255 / 0.35), transparent 60%)',
  'golden-hour': 'linear-gradient(140deg, rgb(255 176 82 / 0.32), rgb(120 60 0 / 0.28))',
  'blue-hour': 'linear-gradient(140deg, rgb(70 110 200 / 0.35), rgb(10 20 60 / 0.4))',
  'day-for-night': 'rgb(30 60 140 / 0.4)',
  moonlight:
    'radial-gradient(60% 50% at 70% 15%, rgb(200 220 255 / 0.3), transparent 70%), rgb(8 14 40 / 0.42)',
  'window-light': 'linear-gradient(75deg, rgb(255 250 235 / 0.42) 0 28%, transparent 60%)',
  'practical-light': 'radial-gradient(45% 40% at 65% 60%, rgb(255 190 110 / 0.4), transparent 70%)',
  firelight: 'radial-gradient(80% 55% at 50% 110%, rgb(255 120 40 / 0.45), transparent 70%)',
  'venetian-blinds':
    'repeating-linear-gradient(0deg, rgb(0 0 0 / 0.35) 0 1.4rem, transparent 1.4rem 3.2rem)',
  'dappled-light':
    'radial-gradient(18% 14% at 25% 30%, rgb(255 250 220 / 0.4), transparent), radial-gradient(15% 12% at 70% 20%, rgb(255 250 220 / 0.35), transparent), radial-gradient(20% 16% at 55% 65%, rgb(255 250 220 / 0.3), transparent), radial-gradient(14% 11% at 20% 75%, rgb(255 250 220 / 0.32), transparent), rgb(0 0 0 / 0.18)',
  'volumetric-light':
    'linear-gradient(105deg, transparent 40%, rgb(255 255 255 / 0.18) 46%, transparent 52%), linear-gradient(75deg, transparent 55%, rgb(255 255 255 / 0.14) 61%, transparent 67%), linear-gradient(180deg, rgb(255 255 255 / 0.12), transparent 45%)',
  'flat-light': 'rgb(255 255 255 / 0.14)',
  'neon-light':
    'radial-gradient(50% 45% at 15% 20%, rgb(255 45 149 / 0.3), transparent), radial-gradient(50% 45% at 85% 80%, rgb(0 240 255 / 0.28), transparent), rgb(4 6 16 / 0.35)',
  'teal-orange': 'linear-gradient(140deg, rgb(255 140 60 / 0.28), rgb(0 90 110 / 0.38))',
  'monochrome-red': 'rgb(200 20 40 / 0.42)',
  'screen-glow': 'radial-gradient(75% 60% at 50% 45%, rgb(120 190 255 / 0.28), rgb(4 8 20 / 0.4))',
  'passing-light':
    'linear-gradient(115deg, transparent 30%, rgb(255 255 255 / 0.3) 46%, transparent 62%)',
  'strobe-light':
    'repeating-linear-gradient(115deg, rgb(255 255 255 / 0.22) 0 3rem, rgb(0 0 0 / 0.28) 3rem 6rem)',
  'theatrical-light':
    'radial-gradient(60% 55% at 10% 10%, rgb(255 60 90 / 0.32), transparent), radial-gradient(60% 55% at 90% 90%, rgb(60 90 255 / 0.32), transparent), rgb(0 0 0 / 0.3)',
};

/**
 * Reglas del preset de estilo visual para el HTML plano (y sus derivados
 * Astro/Angular, que comparten `stylesCss`). Sin atributo: el CSS ya se
 * genera por diseño, así que aquí salen solo las del estilo activo.
 */
export function visualStyleCss(style: string): string {
  switch (style) {
    case 'vintage':
      return `
/* ── Estilo visual: vintage (los70) ───────────────────────────────── */
h1, h2, h3 { letter-spacing: 0.06em; text-transform: uppercase; }
img { filter: sepia(0.25) saturate(0.92) contrast(1.04); }
`;
    case 'cyberpunk':
      return `
/* ── Estilo visual: cyberpunk ─────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; }
h1, h2, h3 {
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-shadow: 0 0 14px color-mix(in srgb, var(--color-primary) 65%, transparent);
}
`;
    case 'brutalist':
      return `
/* ── Estilo visual: brutalista ────────────────────────────────────── */
:root {
  --radius-sm: 0;
  --radius-md: 0;
  --radius-lg: 0;
  --shadow-sm: 3px 3px 0 rgb(0 0 0 / 0.85);
  --shadow-md: 6px 6px 0 rgb(0 0 0 / 0.85);
  --shadow-lg: 10px 10px 0 rgb(0 0 0 / 0.85);
}
h1, h2, h3 { text-transform: uppercase; font-weight: 800; }
`;
    case 'y2k':
      return `
/* ── Estilo visual: Y2K ───────────────────────────────────────────── */
:root { --radius-sm: 0.6rem; --radius-md: 1rem; --radius-lg: 1.75rem; }
h1, h2 {
  background: linear-gradient(120deg, var(--color-secondary), var(--color-accent), var(--color-primary));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
`;
    case 'vaporwave':
      return `
/* ── Estilo visual: vaporwave ─────────────────────────────────────── */
h1, h2, h3 {
  text-transform: uppercase;
  letter-spacing: 0.14em;
  background: linear-gradient(180deg, var(--color-accent), var(--color-secondary));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
img { filter: saturate(1.35) contrast(1.05); }
`;
    case 'synthwave':
      return `
/* ── Estilo visual: synthwave ─────────────────────────────────────── */
h1, h2, h3 {
  font-style: italic;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  background: linear-gradient(120deg, var(--color-primary), var(--color-accent));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 10px color-mix(in srgb, var(--color-primary) 55%, transparent));
}
`;
    case 'artdeco':
      return `
/* ── Estilo visual: Art Déco ──────────────────────────────────────── */
h1, h2, h3 {
  text-transform: uppercase;
  letter-spacing: 0.16em;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.45em;
}
`;
    case 'swiss':
      return `
/* ── Estilo visual: Suizo ─────────────────────────────────────────── */
h1, h2, h3 {
  letter-spacing: -0.03em;
  line-height: 1.05;
  font-weight: 800;
  text-wrap: balance;
}
`;
    case 'memphis':
      return `
/* ── Estilo visual: Memphis ───────────────────────────────────────── */
:root {
  --shadow-sm: 3px 3px 0 var(--color-secondary);
  --shadow-md: 6px 6px 0 var(--color-accent);
  --shadow-lg: 10px 10px 0 var(--color-primary);
}
h1, h2, h3 { text-transform: uppercase; font-weight: 800; }
`;
    case 'riso':
      return `
/* ── Estilo visual: Risograph ─────────────────────────────────────── */
body { position: relative; }
body::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.14;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)'/%3E%3C/svg%3E");
}
h1, h2, h3 { text-transform: uppercase; letter-spacing: 0.05em; }
img { filter: saturate(1.3) contrast(1.12); }
`;
    case 'glitch':
      return `
/* ── Estilo visual: glitch ────────────────────────────────────────── */
h1, h2, h3 {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  text-shadow:
    2px 0 color-mix(in srgb, var(--color-error) 75%, transparent),
    -2px 0 color-mix(in srgb, var(--color-secondary) 75%, transparent);
}
`;
    case 'gothic':
      return `
/* ── Estilo visual: gótico ────────────────────────────────────────── */
h1, h2, h3 {
  font-family: Georgia, 'Times New Roman', serif;
  font-variant: small-caps;
  letter-spacing: 0.05em;
  font-weight: 700;
}
`;
    case 'glass':
      return `
/* ── Estilo visual: glass ─────────────────────────────────────────── */
:root {
  --color-surface: color-mix(in srgb, var(--color-background) 55%, transparent);
  --radius-md: 0.9rem;
  --radius-lg: 1.25rem;
  --shadow-lg: 0 18px 40px rgb(0 0 0 / 0.18);
}
[class*='card' i], .pricing, .testimonial {
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
`;
    case 'aero':
      return `
/* ── Estilo visual: Frutiger Aero ─────────────────────────────────── */
:root {
  --radius-sm: 0.5rem;
  --radius-md: 1rem;
  --radius-lg: 1.75rem;
  --shadow-sm: 0 2px 8px rgb(0 0 0 / 0.1);
  --shadow-md: 0 10px 26px color-mix(in srgb, var(--color-primary) 22%, rgb(0 0 0 / 0.1));
  --shadow-lg: 0 18px 44px color-mix(in srgb, var(--color-secondary) 25%, rgb(0 0 0 / 0.12));
}
img { filter: saturate(1.15) brightness(1.05); }
`;
    case 'webcore':
      return `
/* ── Estilo visual: web retro90s ──────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; }
body, h1, h2, h3 { font-family: 'Times New Roman', Times, serif; }
h1, h2, h3 { letter-spacing: 0; text-transform: none; font-weight: 700; }
a { text-decoration: underline; }
`;
    case 'minimalism':
      return `
/* ── Estilo visual: minimalismo ────────────────────────────────────── */
:root { --shadow-sm: none; --shadow-md: 0 1px 3px rgb(0 0 0 / 0.08); --shadow-lg: 0 8px 24px rgb(0 0 0 / 0.1); --radius-sm: 0; --radius-md: 2px; --radius-lg: 4px; }
h1, h2, h3 { font-weight: 300; letter-spacing: 0.01em; text-transform: none; }
`;
    case 'maximalism':
      return `
/* ── Estilo visual: maximalismo ────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 3px 3px 0 var(--color-primary); --shadow-md: 6px 6px 0 var(--color-secondary), 12px 12px 0 var(--color-accent); --shadow-lg: 10px 10px 0 var(--color-primary), 20px 20px 0 var(--color-secondary); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: -0.02em; text-shadow: 4px 4px 0 var(--color-accent); }
`;
    case 'futuristic':
      return `
/* ── Estilo visual: futurista ──────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; }
h1, h2, h3 { text-transform: uppercase; letter-spacing: 0.18em; text-shadow: 0 0 18px color-mix(in srgb, var(--color-primary) 55%, transparent), 0 0 48px color-mix(in srgb, var(--color-accent) 30%, transparent); }
[class*='card' i] { border: 1px solid color-mix(in srgb, var(--color-primary) 45%, transparent); clip-path: polygon(0 0, calc(100% - 1.2rem) 0, 100% 1.2rem, 100% 100%, 1.2rem 100%, 0 calc(100% - 1.2rem)); }
`;
    case 'vector-art':
      return `
/* ── Estilo visual: arte vectorial ─────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 4px; --radius-lg: 6px; --shadow-sm: 3px 3px 0 rgb(0 0 0 / 0.9); --shadow-md: 5px 5px 0 rgb(0 0 0 / 0.9); --shadow-lg: 8px 8px 0 rgb(0 0 0 / 0.9); }
[class*='card' i] { border: 2px solid rgb(0 0 0 / 0.9); }
img { filter: saturate(1.3) contrast(1.15); }
`;
    case 'collage-art':
      return `
/* ── Estilo visual: collage ────────────────────────────────────────── */
[class*='card' i]:nth-child(odd) { rotate: -1.2deg; box-shadow: 4px 6px 0 rgb(0 0 0 / 0.15); }
[class*='card' i]:nth-child(even) { rotate: 1deg; box-shadow: -4px 6px 0 rgb(0 0 0 / 0.15); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: 0.03em; rotate: -0.6deg; }
`;
    case 'pop-art':
      return `
/* ── Estilo visual: pop art ────────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 4px 4px 0 rgb(0 0 0 / 0.85); --shadow-md: 7px 7px 0 rgb(0 0 0 / 0.85); --shadow-lg: 11px 11px 0 rgb(0 0 0 / 0.85); }
[class*='card' i] { border: 3px solid rgb(0 0 0 / 0.85); background-image: radial-gradient(color-mix(in srgb, var(--color-text) 14%, transparent) 1.2px, transparent 1.2px); background-size: 10px 10px; }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; text-shadow: 5px 5px 0 var(--color-accent); }
`;
    case 'clay':
      return `
/* ── Estilo visual: clay ───────────────────────────────────────────── */
:root { --radius-sm: 0.8rem; --radius-md: 1.4rem; --radius-lg: 2rem; --shadow-sm: 0 2px 6px rgb(0 0 0 / 0.12); --shadow-md: inset 0 -5px 0 rgb(0 0 0 / 0.08), 0 12px 26px rgb(0 0 0 / 0.16); --shadow-lg: inset 0 -7px 0 rgb(0 0 0 / 0.08), 0 22px 44px rgb(0 0 0 / 0.2); }
[class*='card' i] { border: none; border-radius: var(--radius-lg); }
`;
    case 'pixel-art':
      return `
/* ── Estilo visual: pixel art ──────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 3px 3px 0 rgb(0 0 0 / 0.75); --shadow-md: 5px 5px 0 rgb(0 0 0 / 0.75); --shadow-lg: 8px 8px 0 rgb(0 0 0 / 0.75); }
img { image-rendering: pixelated; }
h1, h2, h3 { font-family: 'Courier New', Courier, monospace; text-transform: uppercase; letter-spacing: 0.08em; text-shadow: 3px 3px 0 rgb(0 0 0 / 0.45); }
`;
    case 'editorial':
      return `
/* ── Estilo visual: editorial ──────────────────────────────────────── */
:root { --shadow-sm: none; --shadow-md: none; --shadow-lg: 0 14px 30px rgb(0 0 0 / 0.12); --radius-sm: 0; --radius-md: 0; --radius-lg: 0; }
h1, h2, h3 { font-family: Georgia, 'Times New Roman', serif; text-transform: none; letter-spacing: -0.01em; font-weight: 700; border-bottom: 2px solid currentColor; padding-bottom: 0.25em; }
`;
    case 'surreal':
      return `
/* ── Estilo visual: surreal ────────────────────────────────────────── */
h1, h2, h3 { font-style: italic; letter-spacing: 0.04em; rotate: -1.5deg; }
img { filter: hue-rotate(-18deg) saturate(1.25) contrast(1.05); }
[class*='card' i] { border-radius: 45% 55% 52% 48% / 55% 48% 52% 45%; }
`;
    case 'bohemian':
      return `
/* ── Estilo visual: bohemio ────────────────────────────────────────── */
:root { --radius-sm: 0.6rem; --radius-md: 1.1rem; --radius-lg: 1.6rem; --shadow-sm: 0 2px 8px rgb(0 0 0 / 0.1); --shadow-md: 0 10px 24px rgb(0 0 0 / 0.14); --shadow-lg: 0 18px 40px rgb(0 0 0 / 0.18); }
[class*='card' i] { border: 2px dashed color-mix(in srgb, var(--color-text) 35%, transparent); }
h1, h2, h3 { font-family: Georgia, 'Times New Roman', serif; font-style: italic; text-transform: none; letter-spacing: 0.02em; }
`;
    case 'victorian':
      return `
/* ── Estilo visual: victoriano ─────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 2px 2px 0 rgb(0 0 0 / 0.35); --shadow-md: 4px 4px 0 rgb(0 0 0 / 0.35), 0 0 0 1px rgb(0 0 0 / 0.35) inset; --shadow-lg: 7px 7px 0 rgb(0 0 0 / 0.35), 0 0 0 3px rgb(0 0 0 / 0.35) inset; }
[class*='card' i] { border: 4px double color-mix(in srgb, var(--color-text) 60%, transparent); }
h1, h2, h3 { font-family: Georgia, 'Times New Roman', serif; font-variant: small-caps; letter-spacing: 0.08em; text-transform: lowercase; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.3em; }
`;
    case 'graffiti':
      return `
/* ── Estilo visual: graffiti ───────────────────────────────────────── */
h1, h2, h3 { text-transform: uppercase; font-weight: 900; font-style: italic; letter-spacing: 0.02em; rotate: -2deg; text-shadow: 3px 3px 0 var(--color-accent), 6px 6px 0 color-mix(in srgb, var(--color-primary) 70%, transparent); }
[class*='card' i] { border: 3px solid rgb(0 0 0 / 0.85); border-radius: 10px 22px 12px 26px; rotate: -0.8deg; }
img { filter: contrast(1.15) saturate(1.2); }
`;
    case 'aurora':
      return `
/* ── Estilo visual: aurora ─────────────────────────────────────────── */
:root { --radius-sm: 0.5rem; --radius-md: 1rem; --radius-lg: 1.6rem; --shadow-sm: 0 4px 12px color-mix(in srgb, var(--color-primary) 18%, transparent); --shadow-md: 0 14px 32px color-mix(in srgb, var(--color-secondary) 22%, transparent); --shadow-lg: 0 24px 56px color-mix(in srgb, var(--color-accent) 26%, transparent); }
h1, h2, h3 { background: linear-gradient(110deg, var(--color-primary), var(--color-secondary), var(--color-accent), var(--color-primary)); background-size: 220% auto; -webkit-background-clip: text; background-clip: text; color: transparent; }
`;
    case 'handwritten':
      return `
/* ── Estilo visual: manuscrito ─────────────────────────────────────── */
body { font-family: 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive; }
:root { --radius-sm: 0.3rem; --radius-md: 0.7rem; --radius-lg: 1.2rem; }
h1, h2, h3 { font-family: 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive; text-transform: none; font-weight: 700; letter-spacing: 0; rotate: -1deg; }
[class*='card' i] { border: 2px solid color-mix(in srgb, var(--color-text) 45%, transparent); }
`;
    case 'neon-punk':
      return `
/* ── Estilo visual: neon punk ──────────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 4px 4px 0 rgb(0 0 0 / 0.9); --shadow-md: 7px 7px 0 rgb(0 0 0 / 0.9); --shadow-lg: 12px 12px 0 rgb(0 0 0 / 0.9); }
[class*='card' i] { border: 3px solid rgb(0 0 0 / 0.9); background-image: radial-gradient(color-mix(in srgb, var(--color-text) 12%, transparent) 1.2px, transparent 1.2px); background-size: 9px 9px; }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; font-style: italic; letter-spacing: 0.03em; text-shadow: 0 0 16px color-mix(in srgb, var(--color-accent) 70%, transparent), 4px 4px 0 rgb(0 0 0 / 0.9); }
`;
    case 'ligne-claire':
      return `
/* ── Estilo visual: ligne claire ───────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 4px; --radius-lg: 6px; --shadow-sm: none; --shadow-md: none; --shadow-lg: none; }
[class*='card' i] { border: 3px solid rgb(0 0 0 / 0.9); border-radius: var(--radius-md); }
h1, h2, h3 { text-transform: uppercase; font-weight: 800; letter-spacing: 0.04em; text-shadow: none; }
img { filter: saturate(1.15) contrast(1.08); }
`;
    case 'graphic-noir':
      return `
/* ── Estilo visual: graphic noir ───────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 5px 5px 0 rgb(0 0 0 / 0.95); --shadow-md: 9px 9px 0 rgb(0 0 0 / 0.95); --shadow-lg: 14px 14px 0 rgb(0 0 0 / 0.95); }
[class*='card' i] { border: none; border-left: 8px solid rgb(0 0 0 / 0.95); rotate: -1.5deg; }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: -0.04em; line-height: 0.95; transform: scaleX(0.92); }
`;
    case 'superflat':
      return `
/* ── Estilo visual: superflat ──────────────────────────────────────── */
:root { --radius-sm: 1rem; --radius-md: 1.6rem; --radius-lg: 2.4rem; --shadow-sm: 4px 4px 0 rgb(0 0 0 / 0.9); --shadow-md: 8px 8px 0 rgb(0 0 0 / 0.9); --shadow-lg: 14px 14px 0 rgb(0 0 0 / 0.9); }
[class*='card' i] { border: 4px solid rgb(0 0 0 / 0.9); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: 0.01em; -webkit-text-stroke: 2px rgb(0 0 0 / 0.9); text-shadow: 6px 6px 0 var(--color-accent); }
`;
    case 'cartoon-modern':
      return `
/* ── Estilo visual: cartoon modern ─────────────────────────────────── */
:root { --radius-sm: 0.3rem; --radius-md: 0.8rem; --radius-lg: 1.4rem; --shadow-sm: 4px 4px 0 color-mix(in srgb, var(--color-text) 85%, transparent); --shadow-md: 8px 8px 0 color-mix(in srgb, var(--color-text) 85%, transparent); --shadow-lg: 14px 14px 0 color-mix(in srgb, var(--color-text) 85%, transparent); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: -0.03em; line-height: 0.95; rotate: -1.5deg; text-shadow: 5px 5px 0 var(--color-secondary); }
`;
    case 'constructivism':
      return `
/* ── Estilo visual: constructivismo ────────────────────────────────── */
:root { --radius-sm: 0; --radius-md: 0; --radius-lg: 0; --shadow-sm: 4px 4px 0 rgb(0 0 0 / 0.85); --shadow-md: 8px 8px 0 rgb(0 0 0 / 0.85); --shadow-lg: 14px 14px 0 rgb(0 0 0 / 0.85); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: -0.05em; line-height: 0.9; border-left: 0.35em solid var(--color-accent); padding-left: 0.3em; transform: scaleX(0.95); }
[class*='card' i] { border: none; border-top: 6px solid var(--color-accent); rotate: -1deg; }
`;
    case 'caricature':
      return `
/* ── Estilo visual: caricatura ─────────────────────────────────────── */
:root { --radius-sm: 0.5rem; --radius-md: 1rem; --radius-lg: 1.6rem; }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; font-style: italic; letter-spacing: -0.04em; line-height: 0.9; text-shadow: 3px 3px 0 rgb(0 0 0 / 0.9), 6px 6px 0 var(--color-accent); }
[class*='card' i] { border: 4px solid rgb(0 0 0 / 0.9); border-radius: 1.5rem 0.6rem 1.5rem 0.6rem; rotate: -1.5deg; }
`;
    case 'anime':
      return `
/* ── Estilo visual: anime ──────────────────────────────────────────── */
:root { --radius-sm: 0.4rem; --radius-md: 0.9rem; --radius-lg: 1.4rem; --shadow-sm: 3px 3px 0 rgb(0 0 0 / 0.8); --shadow-md: 6px 6px 0 rgb(0 0 0 / 0.8); --shadow-lg: 10px 10px 0 rgb(0 0 0 / 0.8); }
[class*='card' i] { border: 2px solid rgb(0 0 0 / 0.8); background-image: repeating-linear-gradient(-45deg, transparent 0 0.7rem, color-mix(in srgb, var(--color-text) 7%, transparent) 0.7rem 0.85rem); }
h1, h2, h3 { text-transform: uppercase; font-weight: 900; letter-spacing: 0.02em; -webkit-text-stroke: 1.5px rgb(0 0 0 / 0.8); text-shadow: 5px 5px 0 var(--color-primary); rotate: -2deg; }
`;
    default:
      return '';
  }
}

/**
 * Genera el proyecto HTML plano: una página por ruta + `styles.css` +
 * `404.html`. Aplica las traducciones vigentes (`meta.lang`) para que el
 * HTML salga en el idioma del diseño.
 */
export function plainFiles(spec: DesignSpec): ExportedFile[] {
  const design = applyTranslations(spec);
  const files = hrefMap(design);

  const pages: ExportedFile[] = design.pages.map((page) => ({
    path: files.get(page.path)!,
    content: pageHtml(design, page, files),
  }));

  return [
    { path: 'index.html', content: pageHtml(design, null, files) },
    ...pages,
    { path: 'styles.css', content: stylesCss(design) },
    { path: '404.html', content: notFoundHtml(design, files) },
  ].sort((left, right) => left.path.localeCompare(right.path));
}
