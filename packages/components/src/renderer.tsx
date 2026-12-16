import type { ComponentSpec } from '@designed/schema';

import { BlogPostCard } from './cards/BlogPostCard';
import { FeatureCard } from './cards/FeatureCard';
import { FeatureList } from './cards/FeatureList';
import { FaqList } from './cards/FaqList';
import { LogoCloud } from './cards/LogoCloud';
import { PricingCard } from './cards/PricingCard';
import { ProductCard } from './cards/ProductCard';
import { Stat } from './cards/Stat';
import { TeamMemberCard } from './cards/TeamMemberCard';
import { TestimonialCard } from './cards/TestimonialCard';
import { Carousel } from './carousel/Carousel';
import { Badge } from './primitives/Badge';
import { BodyText } from './primitives/BodyText';
import { ButtonGroup } from './primitives/ButtonGroup';
import { Callout } from './primitives/Callout';
import { ContactForm } from './primitives/ContactForm';
import { Countdown } from './primitives/Countdown';
import { Divider } from './primitives/Divider';
import { Figure } from './primitives/Figure';
import { Heading } from './primitives/Heading';
import { Image } from './primitives/Image';
import { Marquee } from './primitives/Marquee';
import { ProgressBar } from './primitives/ProgressBar';
import { Rating } from './primitives/Rating';
import { Spacer } from './primitives/Spacer';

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
    default:
      return null;
  }
}
