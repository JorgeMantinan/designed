import { z } from 'zod';

import { animationSchema } from './animation';
import { alignSchema, cssUrlSchema, hexColorSchema, idSchema, pxSchema } from './common';
import { SOCIAL_PLATFORMS } from './common';
import { imageOverlaySchema } from './overlay';
import { LIGHTING_STYLES } from './tokens';

/**
 * Components: the atoms the user drags into columns.
 *
 * This is a discriminated union on `type`: adding a new primitive to the
 * product = adding one member here + one renderer + one codegen emitter.
 * Every component carries a unique `id` and an optional animation slot.
 */

export const buttonVariantSchema = z.enum([
  'solid',
  'outline',
  'ghost',
  'gradient',
  'soft',
  'glass',
  'neon',
  'brutal',
]);
/** Button shapes: 'theme' follows the global radius; the rest are fixed forms. */
export const buttonShapeSchema = z.enum([
  'theme',
  'rect',
  'rounded',
  'pill',
  'circle',
  'tag',
  'bubble',
]);
export const buttonSizeSchema = z.enum(['sm', 'md', 'lg']);
export const toneSchema = z.enum(['default', 'primary', 'muted', 'inverse']);
export const radiusSizeSchema = z.enum(['none', 'sm', 'md', 'lg', 'pill']);
export const shadowSizeSchema = z.enum(['none', 'sm', 'md', 'lg']);

/** A call-to-action button. Nested inside button groups, cards, pricing, header... */
export const buttonSchema = z.object({
  id: idSchema,
  label: z.string().min(1).max(60),
  href: cssUrlSchema.default('#'),
  variant: buttonVariantSchema.default('solid'),
  size: buttonSizeSchema.default('md'),
  /** Icon name from the icon set (e.g. "arrow-right"). */
  icon: z.string().min(1).max(40).optional(),
  newTab: z.boolean().default(false),
  /** Button shape; 'theme' follows the global corner radius. */
  shape: buttonShapeSchema.default('theme'),
  /** Custom color; overrides the variant's palette color. */
  color: hexColorSchema.optional(),
  /** Custom color on hover; falls back to a darker mix of the color. */
  hoverColor: hexColorSchema.optional(),
  /** Opacity of the hover color (0-1). Only applies with a custom color. */
  hoverOpacity: z.number().min(0).max(1).optional(),
  animation: animationSchema.optional(),
  /** Photographic light painted over the button (see LIGHTING_STYLES). */
  lighting: z.enum(LIGHTING_STYLES).default('none'),
});

export const headingSchema = z.object({
  type: z.literal('heading'),
  id: idSchema,
  /** HTML heading level 1-6. */
  level: z.number().int().min(1).max(6).default(2),
  text: z.string().min(1).max(200),
  /** Visual size when you want to decouple it from the semantic level. */
  size: z.enum(['display', 'xl', 'lg', 'md', 'sm']).optional(),
  align: alignSchema.default('left'),
  tone: toneSchema.default('default'),
  /** Custom text color; overrides the tone's color. */
  color: hexColorSchema.optional(),
  animation: animationSchema.optional(),
});

export const textSchema = z.object({
  type: z.literal('text'),
  id: idSchema,
  text: z.string().min(1).max(2000),
  align: alignSchema.default('left'),
  tone: toneSchema.default('default'),
  /** Custom text color; overrides the tone's color. */
  color: hexColorSchema.optional(),
  /** Caps the paragraph width for readability (px). */
  maxWidthPx: pxSchema.max(1200).optional(),
  animation: animationSchema.optional(),
});

export const buttonGroupSchema = z.object({
  type: z.literal('buttonGroup'),
  id: idSchema,
  buttons: z.array(buttonSchema).min(1).max(5),
  direction: z.enum(['row', 'column']).default('row'),
  align: alignSchema.default('left'),
  gapPx: pxSchema.optional(),
  animation: animationSchema.optional(),
});

export const badgeSchema = z.object({
  type: z.literal('badge'),
  id: idSchema,
  label: z.string().min(1).max(40),
  tone: z.enum(['primary', 'secondary', 'accent', 'neutral']).default('primary'),
});

export const imageSchema = z.object({
  type: z.literal('image'),
  id: idSchema,
  src: cssUrlSchema,
  alt: z.string().max(200).default(''),
  overlay: imageOverlaySchema.optional(),
  radius: radiusSizeSchema.default('md'),
  shadow: shadowSizeSchema.default('none'),
  ratio: z.enum(['auto', '1:1', '4:3', '16:9', '3:4', '21:9']).default('auto'),
  animation: animationSchema.optional(),
});

export const featureCardSchema = z.object({
  type: z.literal('featureCard'),
  id: idSchema,
  /** Icon name from the icon set (e.g. "zap"). */
  icon: z.string().min(1).max(40).optional(),
  title: z.string().min(1).max(80),
  text: z.string().min(1).max(400),
  align: alignSchema.default('left'),
  href: cssUrlSchema.optional(),
  animation: animationSchema.optional(),
});

export const pricingCardSchema = z.object({
  type: z.literal('pricingCard'),
  id: idSchema,
  planName: z.string().min(1).max(40),
  price: z.string().min(1).max(20),
  currency: z.string().min(1).max(6).default('$'),
  period: z.string().max(24).default('/month'),
  features: z.array(z.string().min(1).max(120)).min(1).max(10),
  highlighted: z.boolean().default(false),
  cta: buttonSchema.optional(),
  animation: animationSchema.optional(),
});

export const testimonialCardSchema = z.object({
  type: z.literal('testimonialCard'),
  id: idSchema,
  quote: z.string().min(1).max(500),
  author: z.string().min(1).max(60),
  role: z.string().max(60).optional(),
  avatarUrl: cssUrlSchema.optional(),
  rating: z.number().int().min(0).max(5).default(5),
  animation: animationSchema.optional(),
});

export const statSchema = z.object({
  type: z.literal('stat'),
  id: idSchema,
  value: z.string().min(1).max(12),
  label: z.string().min(1).max(60),
  suffix: z.string().max(8).optional(),
  animation: animationSchema.optional(),
});

export const featureListItemSchema = z.object({
  icon: z.string().min(1).max(40).optional(),
  title: z.string().min(1).max(60),
  text: z.string().min(1).max(300),
});

export const featureListSchema = z.object({
  type: z.literal('featureList'),
  id: idSchema,
  items: z.array(featureListItemSchema).min(1).max(12),
  columns: z.number().int().min(1).max(3).default(3),
  animation: animationSchema.optional(),
});

export const faqItemSchema = z.object({
  question: z.string().min(1).max(160),
  answer: z.string().min(1).max(600),
});

export const faqListSchema = z.object({
  type: z.literal('faqList'),
  id: idSchema,
  items: z.array(faqItemSchema).min(1).max(20),
  /** Corner radius of each item. */
  radius: z.enum(['sm', 'md', 'lg', 'pill']).default('md'),
  /** Accent color for the question rows (text + hover tint). */
  color: hexColorSchema.optional(),
  /** Custom background color of the items. */
  backgroundColor: hexColorSchema.optional(),
  /** Second background color: with `backgroundColor` forms a gradient. */
  backgroundTo: hexColorSchema.optional(),
  animation: animationSchema.optional(),
});

export const logoCloudSchema = z.object({
  type: z.literal('logoCloud'),
  id: idSchema,
  logos: z
    .array(z.object({ src: cssUrlSchema, alt: z.string().max(80).default('') }))
    .min(1)
    .max(24),
  grayscale: z.boolean().default(true),
  animation: animationSchema.optional(),
});

export const carouselSlideSchema = z.object({
  src: cssUrlSchema,
  alt: z.string().max(200).default(''),
  title: z.string().max(80).optional(),
  text: z.string().max(300).optional(),
  overlay: imageOverlaySchema.optional(),
});

export const carouselSchema = z.object({
  type: z.literal('carousel'),
  id: idSchema,
  slides: z.array(carouselSlideSchema).min(1).max(12),
  /** Overlay applied to every slide that does not define its own. */
  overlay: imageOverlaySchema.optional(),
  autoplay: z.boolean().default(true),
  intervalMs: z.number().int().min(2000).max(15000).default(5000),
  showDots: z.boolean().default(true),
  showArrows: z.boolean().default(true),
  ratio: z.enum(['16:9', '4:3', '3:2', '21:9']).default('16:9'),
  animation: animationSchema.optional(),
});

export const dividerSchema = z.object({
  type: z.literal('divider'),
  id: idSchema,
  thicknessPx: z.number().int().min(1).max(10).default(1),
  /** Line style: solid / dashed / dotted / double / gradient / wave. */
  style: z.enum(['solid', 'dashed', 'dotted', 'double', 'gradient', 'wave']).default('solid'),
  /** Custom line color; defaults to a subtle text mix. */
  color: hexColorSchema.optional(),
  animated: z.boolean().default(false),
});

export const contactFormSchema = z.object({
  type: z.literal('contactForm'),
  id: idSchema,
  namePlaceholder: z.string().min(1).max(60).default('Tu nombre'),
  emailPlaceholder: z.string().min(1).max(60).default('Tu email'),
  messagePlaceholder: z.string().min(1).max(120).default('Cuéntanos qué necesitas'),
  buttonText: z.string().min(1).max(40).default('Enviar mensaje'),
  /** Message shown after a (simulated) successful submit — no backend. */
  successMessage: z.string().min(1).max(200).default('¡Gracias! Te responderemos muy pronto.'),
  animation: animationSchema.optional(),
});

export const countdownSchema = z.object({
  type: z.literal('countdown'),
  id: idSchema,
  /** Local target date/time: '2026-12-31T23:59' (invalid → expired state). */
  target: z.string().min(4).max(40),
  /** Optional eyebrow above the clock, e.g. "La oferta termina en". */
  label: z.string().max(80).optional(),
  /** Text shown when the target is reached (or the date is invalid). */
  expiredText: z.string().min(1).max(80).default('¡Ha terminado!'),
  animation: animationSchema.optional(),
});

export const spacerSchema = z.object({
  type: z.literal('spacer'),
  id: idSchema,
  size: z.enum(['xs', 'sm', 'md', 'lg', 'xl', 'xxl']).default('md'),
});

/** Progress bar (skill, completion, storage...): value is a percentage. */
export const progressBarSchema = z.object({
  type: z.literal('progressBar'),
  id: idSchema,
  label: z.string().max(60).optional(),
  value: z.number().min(0).max(100).default(65),
  showValue: z.boolean().default(true),
  tone: z.enum(['primary', 'success', 'warning', 'error']).default('primary'),
  animation: animationSchema.optional(),
});

/** Inline notice (info / success / warning / error) with an optional title. */
export const calloutSchema = z.object({
  type: z.literal('callout'),
  id: idSchema,
  tone: z.enum(['info', 'success', 'warning', 'error']).default('info'),
  title: z.string().max(80).optional(),
  text: z.string().min(1).max(400),
  animation: animationSchema.optional(),
});

/** Star rating with an accessible label ("4 de5 estrellas"). */
export const ratingSchema = z.object({
  type: z.literal('rating'),
  id: idSchema,
  value: z.number().min(0).max(5).default(5),
  label: z.string().max(60).optional(),
  animation: animationSchema.optional(),
});

/** Image with a caption (figure/figcaption semantics). */
export const figureSchema = z.object({
  type: z.literal('figure'),
  id: idSchema,
  src: cssUrlSchema,
  alt: z.string().max(200).default(''),
  caption: z.string().max(200).optional(),
  ratio: z.enum(['auto', '1:1', '4:3', '16:9', '3:4', '21:9']).default('4:3'),
  radius: radiusSizeSchema.default('md'),
  animation: animationSchema.optional(),
});

/** Ecommerce card: photo, name, price, optional badge and buy button. */
export const productCardSchema = z.object({
  type: z.literal('productCard'),
  id: idSchema,
  image: cssUrlSchema,
  name: z.string().min(1).max(60),
  price: z.string().min(1).max(12),
  currency: z.string().max(6).default('€'),
  badge: z.string().max(20).optional(),
  button: buttonSchema.optional(),
  href: cssUrlSchema.optional(),
  animation: animationSchema.optional(),
});

/** Team member: avatar, name, role and up to4 social links. */
export const teamMemberCardSchema = z.object({
  type: z.literal('teamMemberCard'),
  id: idSchema,
  avatar: cssUrlSchema,
  name: z.string().min(1).max(60),
  role: z.string().max(60).optional(),
  social: z
    .array(
      z.object({
        platform: z.enum(SOCIAL_PLATFORMS),
        href: cssUrlSchema,
      }),
    )
    .max(4)
    .default([]),
  animation: animationSchema.optional(),
});

/** Blog card: cover, date, title and excerpt linking to the article. */
export const blogPostCardSchema = z.object({
  type: z.literal('blogPostCard'),
  id: idSchema,
  image: cssUrlSchema,
  date: z.string().min(4).max(40),
  title: z.string().min(1).max(100),
  excerpt: z.string().max(300).optional(),
  href: cssUrlSchema.optional(),
  animation: animationSchema.optional(),
});

/** Infinite CSS marquee (no JavaScript): duplicated track, linear loop. */
export const marqueeSchema = z.object({
  type: z.literal('marquee'),
  id: idSchema,
  text: z.string().min(1).max(120),
  /** Seconds for one full cycle (smaller = faster). */
  speed: z.number().min(4).max(60).default(20),
  animation: animationSchema.optional(),
});

/** Circular avatar with an optional name/role caption. */
export const avatarSchema = z.object({
  type: z.literal('avatar'),
  id: idSchema,
  src: cssUrlSchema,
  alt: z.string().max(200).default(''),
  size: z.enum(['sm', 'md', 'lg']).default('md'),
  name: z.string().max(60).optional(),
  role: z.string().max(60).optional(),
  animation: animationSchema.optional(),
});

/** Image card: photo on top, title and text underneath. */
export const imageCardSchema = z.object({
  type: z.literal('imageCard'),
  id: idSchema,
  image: cssUrlSchema,
  title: z.string().min(1).max(80),
  text: z.string().max(400).optional(),
  badge: z.string().max(20).optional(),
  href: cssUrlSchema.optional(),
  ratio: z.enum(['1:1', '4:3', '16:9', '3:4']).default('4:3'),
  animation: animationSchema.optional(),
});

/** Numbered process (horizontal on wide screens, stacked on mobile). */
export const stepsSchema = z.object({
  type: z.literal('steps'),
  id: idSchema,
  items: z
    .array(
      z.object({
        title: z.string().min(1).max(60),
        text: z.string().max(300).optional(),
      }),
    )
    .min(1)
    .max(6),
  numbered: z.boolean().default(true),
  animation: animationSchema.optional(),
});

/** Native HTML5 video player (no JavaScript, no third-party embeds). */
export const videoSchema = z.object({
  type: z.literal('video'),
  id: idSchema,
  src: cssUrlSchema,
  poster: cssUrlSchema.optional(),
  controls: z.boolean().default(true),
  /**
   * Scroll-scrub ("scroll-cámara"): el scroll mueve `currentTime` del
   * vídeo (0 = entra en pantalla, 1 = sale). Solo con JS; en exports sin
   * JS el vídeo se reproduce con los controles.
   */
  scrub: z.boolean().default(false),
  label: z.string().max(80).optional(),
  animation: animationSchema.optional(),
});

/** Pinterest-style gallery using CSS multi-columns (no JavaScript). */
export const masonrySchema = z.object({
  type: z.literal('masonry'),
  id: idSchema,
  images: z
    .array(z.object({ src: cssUrlSchema, alt: z.string().max(200).default('') }))
    .min(1)
    .max(12),
  columns: z.enum(['2', '3', '4']).default('3'),
  radius: radiusSizeSchema.default('md'),
  animation: animationSchema.optional(),
});

/** Card that flips on hover/focus (CSS3D, no JavaScript). */
export const flipCardSchema = z.object({
  type: z.literal('flipCard'),
  id: idSchema,
  frontTitle: z.string().min(1).max(60),
  frontIcon: z.string().max(40).optional(),
  backText: z.string().min(1).max(400),
  backLabel: z.string().max(40).optional(),
  animation: animationSchema.optional(),
});

/**
 * Content tabs rendered with native radios + CSS (`:checked` siblings):
 * keyboard accessible and zero JavaScript.
 */
export const tabsSchema = z.object({
  type: z.literal('tabs'),
  id: idSchema,
  items: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        title: z.string().max(80).optional(),
        text: z.string().min(1).max(600),
      }),
    )
    .min(2)
    .max(5),
  animation: animationSchema.optional(),
});

/** Image card whose text overlay reveals on hover/focus (CSS only). */
export const hoverRevealCardSchema = z.object({
  type: z.literal('hoverRevealCard'),
  id: idSchema,
  image: cssUrlSchema,
  alt: z.string().max(200).default(''),
  title: z.string().min(1).max(60),
  text: z.string().min(1).max(400),
  href: cssUrlSchema.optional(),
  ratio: z.enum(['1:1', '4:3', '16:9']).default('4:3'),
  animation: animationSchema.optional(),
});

/** Breadcrumb trail: the LAST item is the current page (aria-current). */
export const breadcrumbsSchema = z.object({
  type: z.literal('breadcrumbs'),
  id: idSchema,
  items: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        href: cssUrlSchema,
      }),
    )
    .min(2)
    .max(6),
  animation: animationSchema.optional(),
});

/**
 * Carousel of card-like components (testimonials, products, features…).
 * The slide union is explicit (no `z.lazy` recursion) so TypeScript can
 * infer the whole schema without circularity; each slide keeps its own
 * globally-unique id.
 */
const cardSlideSchema = z.discriminatedUnion('type', [
  testimonialCardSchema,
  productCardSchema,
  featureCardSchema,
  imageCardSchema,
  blogPostCardSchema,
  hoverRevealCardSchema,
]);

export const cardCarouselSchema = z.object({
  type: z.literal('cardCarousel'),
  id: idSchema,
  items: z.array(cardSlideSchema).min(1).max(6),
  animation: animationSchema.optional(),
});

/** Search form that really works without JavaScript: plain GET submit. */
export const searchBarSchema = z.object({
  type: z.literal('searchBar'),
  id: idSchema,
  placeholder: z.string().max(60).default('Buscar…'),
  buttonText: z.string().max(30).default('Buscar'),
  /** Where the GET goes (site search endpoint or a listing page). */
  action: cssUrlSchema.default('/'),
  animation: animationSchema.optional(),
});

/**
 * Plan comparison table: feature rows × plan columns. Cells are free text
 * ('✓', '✗', '2 GB'…) so any model works; `values` align with `plans` by
 * position (the renderer pads missing cells with '—').
 */
export const comparisonTableSchema = z.object({
  type: z.literal('comparisonTable'),
  id: idSchema,
  plans: z
    .array(
      z.object({
        name: z.string().min(1).max(30),
        price: z.string().max(20).optional(),
        highlight: z.boolean().default(false),
      }),
    )
    .min(2)
    .max(4),
  features: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        /** One value per plan, in the same order as `plans`. */
        values: z.array(z.string().max(20)).min(1).max(4),
      }),
    )
    .min(1)
    .max(12),
  animation: animationSchema.optional(),
});

/** Card that leans toward the pointer in 3D (perspective + rotate). */
export const tiltCardSchema = z.object({
  type: z.literal('tiltCard'),
  id: idSchema,
  image: cssUrlSchema.optional(),
  alt: z.string().max(200).default(''),
  title: z.string().min(1).max(80),
  text: z.string().min(1).max(400),
  href: cssUrlSchema.optional(),
  /** How far the card leans toward the pointer (0.2-1, scaled to 12°). */
  intensity: z.number().min(0.2).max(1).default(0.6),
  animation: animationSchema.optional(),
});

/** Small uppercase eyebrow label that sits above a heading. */
export const kickerSchema = z.object({
  type: z.literal('kicker'),
  id: idSchema,
  text: z.string().min(1).max(60),
  align: alignSchema.default('left'),
  tone: toneSchema.default('primary'),
  /** Custom text color; overrides the tone. */
  color: hexColorSchema.optional(),
  animation: animationSchema.optional(),
});

/**
 * Photo collage: cut-out pieces scattered and rotated over each other, each
 * one drifting with the pointer at its own depth (parallax de puntero).
 */
export const collageSchema = z.object({
  type: z.literal('collage'),
  id: idSchema,
  images: z
    .array(
      z.object({
        src: cssUrlSchema,
        alt: z.string().max(200).default(''),
        /** Rotation of the piece in degrees (-20 to 20). */
        rotation: z.number().min(-20).max(20).default(0),
        /** Parallax depth (0.2-1): how far the piece follows the pointer. */
        depth: z.number().min(0.2).max(1).default(0.6),
      }),
    )
    .min(2)
    .max(5),
  animation: animationSchema.optional(),
});

/**
 * Scroll-driven film (Higgsfield-style): a sticky full-screen stage that
 * scrubs through an ordered frame sequence as the visitor scrolls.
 */
export const frameSequenceSchema = z.object({
  type: z.literal('frameSequence'),
  id: idSchema,
  /** Ordered frames of the film (2-30 images). */
  frames: z
    .array(z.object({ src: cssUrlSchema }))
    .min(2)
    .max(30),
  /** Scroll length in viewport heights (2-8): taller = slower. */
  scrollLength: z.number().int().min(2).max(8).default(4),
  label: z.string().max(80).optional(),
  animation: animationSchema.optional(),
});

/** Spiral gallery: thumbnails scattered along a spiral (pointer parallax). */
export const spiralGallerySchema = z.object({
  type: z.literal('spiralGallery'),
  id: idSchema,
  images: z
    .array(z.object({ src: cssUrlSchema, alt: z.string().max(200).default('') }))
    .min(3)
    .max(8),
  animation: animationSchema.optional(),
});

/** Infinite ribbon of images and videos (marquee of media). */
export const mediaRibbonSchema = z.object({
  type: z.literal('mediaRibbon'),
  id: idSchema,
  items: z
    .array(
      z.object({
        src: cssUrlSchema,
        alt: z.string().max(200).default(''),
        /** Render as an autoplaying muted <video> instead of an <img>. */
        video: z.boolean().default(false),
      }),
    )
    .min(2)
    .max(12),
  /** Loop speed multiplier (0.2 slow … 2 fast). */
  speed: z.number().min(0.2).max(2).default(1),
  animation: animationSchema.optional(),
});

/**
 * Particle portrait: the image drawn as drifting particles that shy away
 * from the pointer (falls back to the plain image when the canvas cannot
 * sample it, e.g. CORS).
 */
export const particlePortraitSchema = z.object({
  type: z.literal('particlePortrait'),
  id: idSchema,
  src: cssUrlSchema,
  alt: z.string().max(200).default(''),
  /** Particle budget (300-4000). */
  density: z.number().int().min(300).max(4000).default(1500),
  animation: animationSchema.optional(),
});

/** Link list with a floating preview image that follows the cursor. */
export const hoverPreviewSchema = z.object({
  type: z.literal('hoverPreview'),
  id: idSchema,
  items: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        href: cssUrlSchema.default('#'),
        image: cssUrlSchema,
        hint: z.string().max(80).optional(),
      }),
    )
    .min(2)
    .max(8),
  animation: animationSchema.optional(),
});

/**
 * Every component that can live inside a column.
 * Keep the MVP set here (★★★ primitives) and extend additively.
 */
export const componentSchema = z.discriminatedUnion('type', [
  headingSchema,
  textSchema,
  buttonGroupSchema,
  badgeSchema,
  imageSchema,
  featureCardSchema,
  pricingCardSchema,
  testimonialCardSchema,
  statSchema,
  featureListSchema,
  faqListSchema,
  logoCloudSchema,
  carouselSchema,
  dividerSchema,
  spacerSchema,
  contactFormSchema,
  countdownSchema,
  progressBarSchema,
  calloutSchema,
  ratingSchema,
  figureSchema,
  productCardSchema,
  teamMemberCardSchema,
  blogPostCardSchema,
  marqueeSchema,
  avatarSchema,
  imageCardSchema,
  stepsSchema,
  videoSchema,
  masonrySchema,
  flipCardSchema,
  tabsSchema,
  hoverRevealCardSchema,
  breadcrumbsSchema,
  cardCarouselSchema,
  searchBarSchema,
  comparisonTableSchema,
  tiltCardSchema,
  kickerSchema,
  collageSchema,
  frameSequenceSchema,
  spiralGallerySchema,
  mediaRibbonSchema,
  particlePortraitSchema,
  hoverPreviewSchema,
]);

export type ButtonSpec = z.infer<typeof buttonSchema>;
/** Partial-friendly input variant (labels + href are enough to start). */
export type ButtonInput = z.input<typeof buttonSchema>;
export type ComponentSpec = z.infer<typeof componentSchema>;
export type ComponentType = ComponentSpec['type'];
export type HeadingSpec = z.infer<typeof headingSchema>;
export type TextSpec = z.infer<typeof textSchema>;
export type ButtonGroupSpec = z.infer<typeof buttonGroupSchema>;
export type BadgeSpec = z.infer<typeof badgeSchema>;
export type ImageSpec = z.infer<typeof imageSchema>;
export type FeatureCardSpec = z.infer<typeof featureCardSchema>;
export type PricingCardSpec = z.infer<typeof pricingCardSchema>;
export type TestimonialCardSpec = z.infer<typeof testimonialCardSchema>;
export type StatSpec = z.infer<typeof statSchema>;
export type FeatureListSpec = z.infer<typeof featureListSchema>;
export type FaqListSpec = z.infer<typeof faqListSchema>;
export type LogoCloudSpec = z.infer<typeof logoCloudSchema>;
export type CarouselSpec = z.infer<typeof carouselSchema>;
export type CarouselSlide = z.infer<typeof carouselSlideSchema>;
export type DividerSpec = z.infer<typeof dividerSchema>;
export type SpacerSpec = z.infer<typeof spacerSchema>;
export type ContactFormSpec = z.infer<typeof contactFormSchema>;
export type CountdownSpec = z.infer<typeof countdownSchema>;
export type ProgressBarSpec = z.infer<typeof progressBarSchema>;
export type CalloutSpec = z.infer<typeof calloutSchema>;
export type RatingSpec = z.infer<typeof ratingSchema>;
export type FigureSpec = z.infer<typeof figureSchema>;
export type ProductCardSpec = z.infer<typeof productCardSchema>;
export type TeamMemberCardSpec = z.infer<typeof teamMemberCardSchema>;
export type BlogPostCardSpec = z.infer<typeof blogPostCardSchema>;
export type MarqueeSpec = z.infer<typeof marqueeSchema>;
export type AvatarSpec = z.infer<typeof avatarSchema>;
export type ImageCardSpec = z.infer<typeof imageCardSchema>;
export type StepsSpec = z.infer<typeof stepsSchema>;
export type VideoSpec = z.infer<typeof videoSchema>;
export type MasonrySpec = z.infer<typeof masonrySchema>;
export type FlipCardSpec = z.infer<typeof flipCardSchema>;
export type TabsSpec = z.infer<typeof tabsSchema>;
export type HoverRevealCardSpec = z.infer<typeof hoverRevealCardSchema>;
export type BreadcrumbsSpec = z.infer<typeof breadcrumbsSchema>;
export type CardCarouselSpec = z.infer<typeof cardCarouselSchema>;
export type SearchBarSpec = z.infer<typeof searchBarSchema>;
export type ComparisonTableSpec = z.infer<typeof comparisonTableSchema>;
export type TiltCardSpec = z.infer<typeof tiltCardSchema>;
export type KickerSpec = z.infer<typeof kickerSchema>;
export type CollageSpec = z.infer<typeof collageSchema>;
export type FrameSequenceSpec = z.infer<typeof frameSequenceSchema>;
export type SpiralGallerySpec = z.infer<typeof spiralGallerySchema>;
export type MediaRibbonSpec = z.infer<typeof mediaRibbonSchema>;
export type ParticlePortraitSpec = z.infer<typeof particlePortraitSchema>;
export type HoverPreviewSpec = z.infer<typeof hoverPreviewSchema>;
