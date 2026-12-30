/**
 * Structural mirror of the DesignSpec types, emitted into the exported
 * project as `src/types/spec.ts`. The generated project has no dependency on
 * @designed/*, so these types stand alone: input-friendly (optional fields)
 * to match the component prop types exactly.
 */
export const TYPES_SPEC = `// Tipos estructurales del diseño (generado por designed).
// Espejo sin validación del schema del editor: los datos de design.ts ya se
// validaron al exportar.

export interface EntranceAnimationInput {
  type:
    | 'fade-in'
    | 'slide-up'
    | 'slide-down'
    | 'slide-left'
    | 'slide-right'
    | 'zoom-in'
    | 'blur-in'
    | 'reveal-up'
    | 'flip-in'
    | 'bounce-in'
    | 'typewriter'
    | 'zoom-punch'
    | 'shake'
    | 'flash'
    | 'glitch-in'
    | 'whip-pan'
    | 'torn'
    | 'mask-in';
  durationMs?: number;
  delayMs?: number;
  easing?: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
  trigger?: 'scroll' | 'load';
  once?: boolean;
}

export interface HoverAnimationInput {
  type:
    | 'none'
    | 'lift'
    | 'scale'
    | 'glow'
    | 'tilt'
    | 'shine'
    | 'underline'
    | 'border-draw'
    | 'jelly'
    | 'bounce'
    | 'magnetic'
    | 'parallax'
    | 'tentacles'
    | 'liquid'
    | 'lens';
  durationMs?: number;
  easing?: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
  intensity?: number;
}

export interface AnimationInput {
  entrance?: EntranceAnimationInput;
  hover?: HoverAnimationInput;
}

export interface ImageOverlayInput {
  type?: 'gradient' | 'duotone' | 'vignette';
  direction?:
    | 'to-right'
    | 'to-left'
    | 'to-bottom'
    | 'to-top'
    | 'to-bottom-right'
    | 'to-bottom-left'
    | 'to-top-right'
    | 'to-top-left'
    | 'center';
  color?: string;
  colorTo?: string;
  intensity?: number;
}

/** Presets de iluminación fotográfica (35 con none). */
export type LightingStyle =
  | 'none'
  | 'high-key'
  | 'low-key'
  | 'rembrandt'
  | 'butterfly'
  | 'split-light'
  | 'loop-light'
  | 'broad-light'
  | 'short-light'
  | 'chiaroscuro'
  | 'silhouette'
  | 'rim-light'
  | 'hard-light'
  | 'soft-light'
  | 'bounce-light'
  | 'top-light'
  | 'underlight'
  | 'golden-hour'
  | 'blue-hour'
  | 'day-for-night'
  | 'moonlight'
  | 'window-light'
  | 'practical-light'
  | 'firelight'
  | 'venetian-blinds'
  | 'dappled-light'
  | 'volumetric-light'
  | 'flat-light'
  | 'neon-light'
  | 'teal-orange'
  | 'monochrome-red'
  | 'screen-glow'
  | 'passing-light'
  | 'strobe-light'
  | 'theatrical-light';

export interface ButtonInput {
  id: string;
  label: string;
  href?: string;
  variant?:
    | 'solid'
    | 'outline'
    | 'ghost'
    | 'gradient'
    | 'soft'
    | 'glass'
    | 'neon'
    | 'brutal';
  size?: 'sm' | 'md' | 'lg';
  shape?: 'theme' | 'rect' | 'rounded' | 'pill' | 'circle' | 'tag' | 'bubble';
  icon?: string;
  newTab?: boolean;
  color?: string;
  hoverColor?: string;
  hoverOpacity?: number;
  animation?: AnimationInput;
  /** Photographic light painted over the button. */
  lighting?: LightingStyle;
}

export interface GradientSpec {
  type?: 'linear' | 'radial' | 'conic';
  angle: number;
  stops: { color: string; position?: number }[];
}

export type BackgroundSpec =
  | { type: 'color'; color: string }
  | { type: 'gradient'; gradient: GradientSpec }
  | {
      type: 'image';
      src: string;
      overlay?: ImageOverlayInput;
      size: 'cover' | 'contain';
      position: string;
      fixed: boolean;
    }
  | {
      type: 'interactive';
      effect:
        | 'spotlight'
        | 'cursor-follower'
        | 'thermal-trail'
        | 'particles'
        | 'dots'
        | 'waves'
        | 'retro-grid'
        | 'ripples'
        | 'rain'
        | 'constellation'
        | 'grid-glow'
        | 'matrix'
        | 'confetti'
        | 'snow'
        | 'aurora-curtains'
        | 'fire'
        | 'sparks'
        | 'shooting-stars'
        | 'equalizer'
        | 'shapes'
        | 'bubbles'
        | 'blobs'
        | 'noise';
      baseColor?: string;
      effectColor?: string;
      intensity: number;
      speed: number;
    };

export type InteractiveBackgroundSpec = Extract<BackgroundSpec, { type: 'interactive' }>;

export interface SectionPadding {
  topBottomPx?: number;
  leftRightPx?: number;
}

export type ComponentSpec =
  | {
      type: 'heading';
      id: string;
      level?: number;
      text: string;
      size?: 'display' | 'xl' | 'lg' | 'md' | 'sm';
      align?: 'left' | 'center' | 'right';
      tone?: 'default' | 'primary' | 'muted' | 'inverse';
      color?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'text';
      id: string;
      text: string;
      align?: 'left' | 'center' | 'right';
      tone?: 'default' | 'primary' | 'muted' | 'inverse';
      color?: string;
      maxWidthPx?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'buttonGroup';
      id: string;
      buttons: ButtonInput[];
      direction?: 'row' | 'column';
      align?: 'left' | 'center' | 'right';
      gapPx?: number;
      animation?: AnimationInput;
    }
  | { type: 'badge'; id: string; label: string; tone?: 'primary' | 'secondary' | 'accent' | 'neutral' }
  | {
      type: 'image';
      id: string;
      src: string;
      alt?: string;
      overlay?: ImageOverlayInput;
      radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
      shadow?: 'none' | 'sm' | 'md' | 'lg';
      ratio?: 'auto' | '1:1' | '4:3' | '16:9' | '3:4' | '21:9';
      animation?: AnimationInput;
    }
  | {
      type: 'featureCard';
      id: string;
      icon?: string;
      title: string;
      text: string;
      align?: 'left' | 'center' | 'right';
      href?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'pricingCard';
      id: string;
      planName: string;
      price: string;
      currency?: string;
      period?: string;
      features: string[];
      highlighted?: boolean;
      cta?: ButtonInput;
      animation?: AnimationInput;
    }
  | {
      type: 'testimonialCard';
      id: string;
      quote: string;
      author: string;
      role?: string;
      avatarUrl?: string;
      rating?: number;
      animation?: AnimationInput;
    }
  | { type: 'stat'; id: string; value: string; label: string; suffix?: string; animation?: AnimationInput }
  | {
      type: 'featureList';
      id: string;
      items: { icon?: string; title: string; text: string }[];
      columns?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'faqList';
      id: string;
      items: { question: string; answer: string }[];
      radius?: 'sm' | 'md' | 'lg' | 'pill';
      color?: string;
      backgroundColor?: string;
      backgroundTo?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'logoCloud';
      id: string;
      logos: { src: string; alt?: string }[];
      grayscale?: boolean;
      animation?: AnimationInput;
    }
  | {
      type: 'carousel';
      id: string;
      slides: { src: string; alt?: string; title?: string; text?: string; overlay?: ImageOverlayInput }[];
      overlay?: ImageOverlayInput;
      autoplay?: boolean;
      intervalMs?: number;
      showDots?: boolean;
      showArrows?: boolean;
      ratio?: '16:9' | '4:3' | '3:2' | '21:9';
      animation?: AnimationInput;
    }
  | {
      type: 'divider';
      id: string;
      thicknessPx?: number;
      style?: 'solid' | 'dashed' | 'dotted' | 'double' | 'gradient' | 'wave';
      color?: string;
      animated?: boolean;
    }
  | { type: 'spacer'; id: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' }
  | {
      type: 'contactForm';
      id: string;
      namePlaceholder?: string;
      emailPlaceholder?: string;
      messagePlaceholder?: string;
      buttonText?: string;
      successMessage?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'countdown';
      id: string;
      target: string;
      label?: string;
      expiredText?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'progressBar';
      id: string;
      label?: string;
      value?: number;
      showValue?: boolean;
      tone?: 'primary' | 'success' | 'warning' | 'error';
      animation?: AnimationInput;
    }
  | {
      type: 'callout';
      id: string;
      tone?: 'info' | 'success' | 'warning' | 'error';
      title?: string;
      text: string;
      animation?: AnimationInput;
    }
  | {
      type: 'rating';
      id: string;
      value?: number;
      label?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'figure';
      id: string;
      src: string;
      alt?: string;
      caption?: string;
      ratio?: 'auto' | '1:1' | '4:3' | '16:9' | '3:4' | '21:9';
      radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
      animation?: AnimationInput;
    }
  | {
      type: 'productCard';
      id: string;
      image: string;
      name: string;
      price: string;
      currency?: string;
      badge?: string;
      button?: ButtonInput;
      href?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'teamMemberCard';
      id: string;
      avatar: string;
      name: string;
      role?: string;
      social?: { platform: SocialPlatform; href: string }[];
      animation?: AnimationInput;
    }
  | {
      type: 'blogPostCard';
      id: string;
      image: string;
      date: string;
      title: string;
      excerpt?: string;
      href?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'marquee';
      id: string;
      text: string;
      speed?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'avatar';
      id: string;
      src: string;
      alt?: string;
      size?: 'sm' | 'md' | 'lg';
      name?: string;
      role?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'imageCard';
      id: string;
      image: string;
      title: string;
      text?: string;
      badge?: string;
      href?: string;
      ratio?: '1:1' | '4:3' | '16:9' | '3:4';
      animation?: AnimationInput;
    }
  | {
      type: 'steps';
      id: string;
      items: { title: string; text?: string }[];
      numbered?: boolean;
      animation?: AnimationInput;
    }
  | {
      type: 'video';
      id: string;
      src: string;
      poster?: string;
      controls?: boolean;
      scrub?: boolean;
      label?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'masonry';
      id: string;
      images: { src: string; alt?: string }[];
      columns?: '2' | '3' | '4';
      radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
      animation?: AnimationInput;
    }
  | {
      type: 'flipCard';
      id: string;
      frontTitle: string;
      frontIcon?: string;
      backText: string;
      backLabel?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'tabs';
      id: string;
      items: { label: string; title?: string; text: string }[];
      animation?: AnimationInput;
    }
  | {
      type: 'hoverRevealCard';
      id: string;
      image: string;
      alt?: string;
      title: string;
      text: string;
      href?: string;
      ratio?: '1:1' | '4:3' | '16:9';
      animation?: AnimationInput;
    }
  | {
      type: 'breadcrumbs';
      id: string;
      items: { label: string; href: string }[];
      animation?: AnimationInput;
    }
  | {
      type: 'cardCarousel';
      id: string;
      items: ComponentSpec[];
      animation?: AnimationInput;
    }
  | {
      type: 'searchBar';
      id: string;
      placeholder?: string;
      buttonText?: string;
      action?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'comparisonTable';
      id: string;
      plans: { name: string; price?: string; highlight?: boolean }[];
      features: { label: string; values: string[] }[];
      animation?: AnimationInput;
    }
  | {
      type: 'tiltCard';
      id: string;
      image?: string;
      alt?: string;
      title: string;
      text: string;
      href?: string;
      intensity?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'kicker';
      id: string;
      text: string;
      align?: 'left' | 'center' | 'right';
      tone?: 'default' | 'primary' | 'muted' | 'inverse';
      color?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'collage';
      id: string;
      images: { src: string; alt?: string; rotation?: number; depth?: number }[];
      animation?: AnimationInput;
    }
  | {
      type: 'frameSequence';
      id: string;
      frames: { src: string }[];
      scrollLength?: number;
      label?: string;
      animation?: AnimationInput;
    }
  | {
      type: 'spiralGallery';
      id: string;
      images: { src: string; alt?: string }[];
      animation?: AnimationInput;
    }
  | {
      type: 'mediaRibbon';
      id: string;
      items: { src: string; alt?: string; video?: boolean }[];
      speed?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'particlePortrait';
      id: string;
      src: string;
      alt?: string;
      density?: number;
      animation?: AnimationInput;
    }
  | {
      type: 'hoverPreview';
      id: string;
      items: { label: string; href?: string; image: string; hint?: string }[];
      animation?: AnimationInput;
    };

export interface RowSpec {
  id: string;
  columns: ColumnSpec[];
  gapPx?: number;
  stackBelow?: 'never' | 'tablet' | 'mobile';
}

export interface ColumnSpec {
  id: string;
  span: number;
  components: ComponentSpec[];
  hideOn: ('tablet' | 'mobile')[];
  verticalAlign: 'start' | 'center' | 'end';
  contentAlign: 'stretch' | 'start' | 'center' | 'end';
}

export interface SectionSpec {
  id: string;
  kind?: string;
  rows: RowSpec[];
  background?: BackgroundSpec;
  padding?: SectionPadding;
  width?: 'contained' | 'full';
  minHeight?: 'auto' | 'screen';
  /** Rows drift at different speeds while scrolling (CSS scroll-driven parallax). */
  parallax?: boolean;
  animation?: AnimationInput;
  /** Photographic light painted only over this section. */
  lighting?: LightingStyle;
}

export interface NavChild {
  id: string;
  label: string;
  /** Always present after parse (schema default '#'). */
  href: string;
  badge?: string;
}

export interface NavItem {
  id: string;
  label: string;
  /** Always present after parse (schema default '#'). */
  href: string;
  children: NavChild[];
}

export interface HeaderSpec {
  layout: 'top' | 'angled' | 'sidebar' | 'minimal' | 'corner' | 'floating' | 'bottom' | 'mega';
  sidebarPosition?: 'left' | 'right';
  sticky: boolean;
  transparentOnTop: boolean;
  brand: { name: string; logoUrl?: string; href: string };
  items: NavItem[];
  cta?: ButtonInput;
  itemAnimation?: HoverAnimationInput;
  mobileMenu: 'hamburger-overlay' | 'dropdown' | 'hidden';
  backgroundColor?: string;
  linkColor?: string;
  brandColor?: string;
}

export type SocialPlatform =
  | 'x'
  | 'github'
  | 'instagram'
  | 'linkedin'
  | 'youtube'
  | 'tiktok'
  | 'discord'
  | 'facebook';

export interface FooterSpec {
  /** Rows of columns; each row is its own grid in the rendered footer. */
  rows: {
    id?: string;
    columns: {
      id: string;
      title: string;
      links: { label: string; href?: string }[];
      contentAlign?: 'start' | 'center' | 'end';
    }[];
  }[];
  brandText?: string;
  social: { platform: SocialPlatform; href: string }[];
  newsletter?: boolean;
  copyright?: string;
  /** Bottom-bar legal links (Aviso legal, Privacidad, Cookies…). */
  legal?: { label: string; href: string }[];
  layout?: 'classic' | 'centered' | 'minimal';
  titleColor?: string;
  linkColor?: string;
  itemAnimation?: HoverAnimationInput;
  background?: BackgroundSpec;
  /** Desktop columns per row ('auto' = fill the available width). */
  columnsPerRow?: 'auto' | '1' | '2' | '3' | '4' | '6';
}

export interface ThemeSpec {
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text?: string;
    textMuted?: string;
  };
  /** Visual preset over the palette (finish only, never colors). */
  style?:
    | 'clean'
    | 'vintage'
    | 'cyberpunk'
    | 'brutalist'
    | 'y2k'
    | 'vaporwave'
    | 'synthwave'
    | 'artdeco'
    | 'swiss'
    | 'memphis'
    | 'riso'
    | 'glitch'
    | 'gothic'
    | 'glass'
    | 'aero'
    | 'webcore'
    | 'minimalism'
    | 'maximalism'
    | 'futuristic'
    | 'vector-art'
    | 'collage-art'
    | 'pop-art'
    | 'clay'
    | 'pixel-art'
    | 'editorial'
    | 'surreal'
    | 'bohemian'
    | 'victorian'
    | 'graffiti'
    | 'aurora'
    | 'handwritten'
    | 'neon-punk'
    | 'ligne-claire'
    | 'graphic-noir'
    | 'superflat'
    | 'cartoon-modern'
    | 'constructivism'
    | 'caricature'
    | 'anime';
  /** Lighting layer strength in percent (0-100). */
  lightingIntensity?: number;
  /** Photographic lighting preset painted over the whole design. */
  lighting?: LightingStyle;
  typography?: Record<string, string | number>;
  spacing?: Record<string, number>;
  radius?: Record<string, number>;
  shadow?: Record<string, string>;
  /** Semantic state colors: --color-success / --color-warning / --color-error. */
  states?: Record<string, string>;
}

export interface DesignSpec {
  version: 1;
  meta: {
    name: string;
    description?: string;
    lang?: 'es' | 'en';
    /** Idioma del contenido original (los demás idiomas van en translations). */
    baseLang?: 'es' | 'en';
  };
  theme: ThemeSpec;
  header: HeaderSpec;
  sections: SectionSpec[];
  footer: FooterSpec;
  /** Extra pages beyond the home page (which lives at the spec root). */
  pages: PageSpec[];
  /** Textos traducidos: idioma → id del nodo → ruta de campo → texto. */
  translations?: Record<string, Record<string, Record<string, string>>>;
}

/** Extra page of a multi-page design; chrome comes from the spec root. */
export interface PageSpec {
  id: string;
  name: string;
  /** Public URL path, e.g. '/tienda' (home is always '/'). */
  path: string;
  sections: SectionSpec[];
}

// ── Valores por defecto (espejo del paquete schema: tokens) ─────────────────
// DesignRenderer los usa para detectar esquinas/sombras personalizadas.

export const DEFAULT_RADIUS = { sm: 4, md: 8, lg: 16, pill: 999 } as const;

export const DEFAULT_SHADOW = {
  sm: '0 1px 2px rgb(0 0 0 / 0.08)',
  md: '0 4px 12px rgb(0 0 0 / 0.10)',
  lg: '0 12px 32px rgb(0 0 0 / 0.14)',
} as const;
`;
