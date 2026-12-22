import type { ComponentSpec } from '@designed/schema';

import { BlogPostCard } from './cards/BlogPostCard';
import { CardCarousel } from './cards/CardCarousel';
import { Collage } from './cards/Collage';
import { ComparisonTable } from './cards/ComparisonTable';
import { FeatureCard } from './cards/FeatureCard';
import { FeatureList } from './cards/FeatureList';
import { FaqList } from './cards/FaqList';
import { FlipCard } from './cards/FlipCard';
import { FrameSequence } from './primitives/FrameSequence';
import { HoverPreview } from './cards/HoverPreview';
import { HoverRevealCard } from './cards/HoverRevealCard';
import { ImageCard } from './cards/ImageCard';
import { LogoCloud } from './cards/LogoCloud';
import { Masonry } from './cards/Masonry';
import { MediaRibbon } from './primitives/MediaRibbon';
import { ParticlePortrait } from './cards/ParticlePortrait';
import { PricingCard } from './cards/PricingCard';
import { ProductCard } from './cards/ProductCard';
import { SpiralGallery } from './cards/SpiralGallery';
import { Stat } from './cards/Stat';
import { TeamMemberCard } from './cards/TeamMemberCard';
import { TestimonialCard } from './cards/TestimonialCard';
import { TiltCard } from './cards/TiltCard';
import { Carousel } from './carousel/Carousel';
import { Avatar } from './primitives/Avatar';
import { Badge } from './primitives/Badge';
import { BodyText } from './primitives/BodyText';
import { Breadcrumbs } from './primitives/Breadcrumbs';
import { ButtonGroup } from './primitives/ButtonGroup';
import { Callout } from './primitives/Callout';
import { ContactForm } from './primitives/ContactForm';
import { Countdown } from './primitives/Countdown';
import { Divider } from './primitives/Divider';
import { Figure } from './primitives/Figure';
import { Heading } from './primitives/Heading';
import { Image } from './primitives/Image';
import { Kicker } from './primitives/Kicker';
import { Marquee } from './primitives/Marquee';
import { ProgressBar } from './primitives/ProgressBar';
import { Rating } from './primitives/Rating';
import { SearchBar } from './primitives/SearchBar';
import { Spacer } from './primitives/Spacer';
import { Steps } from './primitives/Steps';
import { Tabs } from './primitives/Tabs';
import { Video } from './primitives/Video';

export interface SpecRendererProps {
  spec: ComponentSpec;
}

/** Maps a ComponentSpec discriminated union to its React component. */
export function SpecRenderer({ spec }: SpecRendererProps) {
  switch (spec.type) {
    case 'heading':
      return <Heading {...spec} />;
    case 'text':
      return <BodyText {...spec} />;
    case 'buttonGroup':
      return <ButtonGroup {...spec} />;
    case 'badge':
      return <Badge {...spec} />;
    case 'image':
      return <Image {...spec} />;
    case 'featureCard':
      return <FeatureCard {...spec} />;
    case 'pricingCard':
      return <PricingCard {...spec} />;
    case 'testimonialCard':
      return <TestimonialCard {...spec} />;
    case 'stat':
      return <Stat {...spec} />;
    case 'featureList':
      return <FeatureList {...spec} />;
    case 'faqList':
      return <FaqList {...spec} />;
    case 'logoCloud':
      return <LogoCloud {...spec} />;
    case 'carousel':
      return <Carousel {...spec} />;
    case 'divider':
      return <Divider {...spec} />;
    case 'spacer':
      return <Spacer {...spec} />;
    case 'contactForm':
      return <ContactForm {...spec} />;
    case 'countdown':
      return <Countdown {...spec} />;
    case 'progressBar':
      return <ProgressBar {...spec} />;
    case 'callout':
      return <Callout {...spec} />;
    case 'rating':
      return <Rating {...spec} />;
    case 'figure':
      return <Figure {...spec} />;
    case 'productCard':
      return <ProductCard {...spec} />;
    case 'teamMemberCard':
      return <TeamMemberCard {...spec} />;
    case 'blogPostCard':
      return <BlogPostCard {...spec} />;
    case 'marquee':
      return <Marquee {...spec} />;
    case 'avatar':
      return <Avatar {...spec} />;
    case 'imageCard':
      return <ImageCard {...spec} />;
    case 'steps':
      return <Steps {...spec} />;
    case 'video':
      return <Video {...spec} />;
    case 'masonry':
      return <Masonry {...spec} />;
    case 'flipCard':
      return <FlipCard {...spec} />;
    case 'tabs':
      return <Tabs {...spec} />;
    case 'hoverRevealCard':
      return <HoverRevealCard {...spec} />;
    case 'breadcrumbs':
      return <Breadcrumbs {...spec} />;
    case 'cardCarousel':
      // `renderChild` evita el import circular CardCarousel ↔ renderer.
      return <CardCarousel {...spec} renderChild={(child) => <SpecRenderer spec={child} />} />;
    case 'searchBar':
      return <SearchBar {...spec} />;
    case 'comparisonTable':
      return <ComparisonTable {...spec} />;
    case 'tiltCard':
      return <TiltCard {...spec} />;
    case 'kicker':
      return <Kicker {...spec} />;
    case 'collage':
      return <Collage {...spec} />;
    case 'frameSequence':
      return <FrameSequence {...spec} />;
    case 'spiralGallery':
      return <SpiralGallery {...spec} />;
    case 'mediaRibbon':
      return <MediaRibbon {...spec} />;
    case 'particlePortrait':
      return <ParticlePortrait {...spec} />;
    case 'hoverPreview':
      return <HoverPreview {...spec} />;
    default:
      return null;
  }
}
