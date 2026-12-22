/**
 * @designed/components — headless-ish primitives for rendered designs.
 *
 * Consume tokens via CSS custom properties (never hardcoded colors); motion
 * via @designed/animations; structure via @designed/schema types. The codegen
 * emits these same files into the exported project, split by folder:
 * primitives/, cards/, carousel/, sections/, header/, footer/.
 *
 * Global styles (load once):
 *   import '@designed/animations/styles.css';
 *   import '@designed/components/styles.css';
 */

/** Categorías de primitivas del catálogo. */
export const PRIMITIVE_KINDS = [
  'layout', // Section, Container, Grid, Split, Masonry
  'navigation', // Header, TopNav, AngledMenu, MegaMenu, Sidebar...
  'hero', // Hero centrado / lateral / fullscreen
  'card', // Feature, Pricing, Testimonial, Product, Blog...
  'content', // Features, FAQ, CTA, Steps, Tabs, Forms...
  'carousel', // Carruseles de imágenes, cards, marquee
  'footer', // Footer multicolumna, barra legal, redes
  'element', // Button, Badge, Avatar, Divider, ProgressBar...
  'background', // Spotlight, malla, partículas, blobs, ondas...
] as const;

export type PrimitiveKind = (typeof PRIMITIVE_KINDS)[number];

export { cx } from './cx';
export type { ClassValue } from './cx';
export { Icon, ICON_NAMES } from './icons';
export type { IconProps } from './icons';
export { backgroundToStyle } from './background-style';
export {
  applyTranslations,
  syncViewIntoSource,
  collectTranslatable,
  setNodeText,
  TRANSLATABLE_FIELDS,
} from './translations';
export type { TranslatableEntry } from './translations';
export { LangSwitcher } from './LangSwitcher';
export type { LangSwitcherProps } from './LangSwitcher';
export { DesignLangProvider, useDesignLang } from './lang';
export type { DesignLang } from './lang';

export { Button, readableText } from './primitives/Button';
export type { ButtonProps, ButtonSize, ButtonVariant } from './primitives/Button';
export { ButtonGroup } from './primitives/ButtonGroup';
export type { ButtonGroupProps } from './primitives/ButtonGroup';
export { Badge } from './primitives/Badge';
export type { BadgeProps } from './primitives/Badge';
export { Heading } from './primitives/Heading';
export type { HeadingProps } from './primitives/Heading';
export { BodyText } from './primitives/BodyText';
export type { BodyTextProps } from './primitives/BodyText';
export { Image } from './primitives/Image';
export type { ImageProps } from './primitives/Image';
export { Divider } from './primitives/Divider';
export type { DividerProps } from './primitives/Divider';
export { Spacer } from './primitives/Spacer';
export type { SpacerProps } from './primitives/Spacer';
export { ContactForm } from './primitives/ContactForm';
export type { ContactFormProps } from './primitives/ContactForm';
export { Countdown } from './primitives/Countdown';
export type { CountdownProps } from './primitives/Countdown';
export { ProgressBar } from './primitives/ProgressBar';
export type { ProgressBarProps } from './primitives/ProgressBar';
export { Callout } from './primitives/Callout';
export type { CalloutProps } from './primitives/Callout';
export { Rating } from './primitives/Rating';
export type { RatingProps } from './primitives/Rating';
export { Figure } from './primitives/Figure';
export type { FigureProps } from './primitives/Figure';
export { Marquee } from './primitives/Marquee';
export type { MarqueeProps } from './primitives/Marquee';
export { Avatar } from './primitives/Avatar';
export type { AvatarProps } from './primitives/Avatar';
export { Steps } from './primitives/Steps';
export type { StepsProps, StepsItem } from './primitives/Steps';
export { Video } from './primitives/Video';
export type { VideoProps } from './primitives/Video';
export { Tabs } from './primitives/Tabs';
export type { TabsProps, TabsItem } from './primitives/Tabs';
export { Breadcrumbs } from './primitives/Breadcrumbs';
export type { BreadcrumbsProps, BreadcrumbItem } from './primitives/Breadcrumbs';
export { SearchBar } from './primitives/SearchBar';
export type { SearchBarProps } from './primitives/SearchBar';
export { Kicker } from './primitives/Kicker';
export type { KickerProps } from './primitives/Kicker';
export { FrameSequence } from './primitives/FrameSequence';
export type { FrameSequenceProps } from './primitives/FrameSequence';
export { SpiralGallery } from './cards/SpiralGallery';
export type { SpiralGalleryProps, SpiralImage } from './cards/SpiralGallery';
export { MediaRibbon } from './primitives/MediaRibbon';
export type { MediaRibbonProps, RibbonItem } from './primitives/MediaRibbon';
export { ParticlePortrait } from './cards/ParticlePortrait';
export type { ParticlePortraitProps } from './cards/ParticlePortrait';
export { HoverPreview } from './cards/HoverPreview';
export type { HoverPreviewProps, PreviewItem } from './cards/HoverPreview';

export { FeatureCard } from './cards/FeatureCard';
export type { FeatureCardProps } from './cards/FeatureCard';
export { PricingCard } from './cards/PricingCard';
export type { PricingCardProps } from './cards/PricingCard';
export { TestimonialCard } from './cards/TestimonialCard';
export type { TestimonialCardProps } from './cards/TestimonialCard';
export { Stat } from './cards/Stat';
export type { StatProps } from './cards/Stat';
export { FeatureList } from './cards/FeatureList';
export type { FeatureListItem, FeatureListProps } from './cards/FeatureList';
export { FaqList } from './cards/FaqList';
export type { FaqItem, FaqListProps } from './cards/FaqList';
export { LogoCloud } from './cards/LogoCloud';
export type { LogoCloudItem, LogoCloudProps } from './cards/LogoCloud';
export { ProductCard } from './cards/ProductCard';
export type { ProductCardProps } from './cards/ProductCard';
export { TeamMemberCard } from './cards/TeamMemberCard';
export type { TeamMemberCardProps } from './cards/TeamMemberCard';
export { BlogPostCard } from './cards/BlogPostCard';
export type { BlogPostCardProps } from './cards/BlogPostCard';
export { ImageCard } from './cards/ImageCard';
export type { ImageCardProps } from './cards/ImageCard';
export { Masonry } from './cards/Masonry';
export type { MasonryImage, MasonryProps } from './cards/Masonry';
export { FlipCard } from './cards/FlipCard';
export type { FlipCardProps } from './cards/FlipCard';
export { HoverRevealCard } from './cards/HoverRevealCard';
export type { HoverRevealCardProps } from './cards/HoverRevealCard';
export { CardCarousel } from './cards/CardCarousel';
export type { CardCarouselProps } from './cards/CardCarousel';
export { ComparisonTable } from './cards/ComparisonTable';
export type {
  ComparisonTableProps,
  ComparisonPlan,
  ComparisonFeature,
} from './cards/ComparisonTable';
export { TiltCard } from './cards/TiltCard';
export type { TiltCardProps } from './cards/TiltCard';
export { Collage } from './cards/Collage';
export type { CollageProps, CollagePiece } from './cards/Collage';

export { Carousel } from './carousel/Carousel';
export type { CarouselProps, CarouselSlideData } from './carousel/Carousel';

export { Section } from './sections/Section';
export type { SectionProps } from './sections/Section';

export { Header } from './header/Header';
export type { HeaderProps } from './header/Header';

export { Footer } from './footer/Footer';
export type { FooterProps } from './footer/Footer';

export { SpecRenderer } from './renderer';
export type { SpecRendererProps } from './renderer';
export { DesignRenderer } from './DesignRenderer';
export type { DesignRendererProps } from './DesignRenderer';
