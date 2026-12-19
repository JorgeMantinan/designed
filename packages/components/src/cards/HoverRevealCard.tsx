import { cx } from '../cx';

import s from './HoverRevealCard.module.scss';

export interface HoverRevealCardProps {
  id?: string;
  image: string;
  alt?: string;
  title: string;
  text: string;
  href?: string;
  ratio?: '1:1' | '4:3' | '16:9';
  className?: string;
}

/**
 * Image card whose text overlay reveals on hover — and on keyboard focus
 * (`tabIndex`) or always on touch devices (`@media (hover: none)`), so the
 * content is never unreachable without a mouse.
 */
export function HoverRevealCard({
  id,
  image,
  alt = '',
  title,
  text,
  href,
  ratio = '4:3',
  className,
}: HoverRevealCardProps) {
  const heading = href ? (
    <a className={s.titleLink} href={href}>
      {title}
    </a>
  ) : (
    title
  );

  return (
    <article id={id} className={cx(s.card, className)} tabIndex={0}>
      <span className={cx(s.media, s[`ratio-${ratio.replace(':', 'x')}`])}>
        <img src={image} alt={alt} loading="lazy" />
      </span>
      <div className={s.overlay}>
        <h3 className={s.title}>{heading}</h3>
        <p className={s.text}>{text}</p>
      </div>
    </article>
  );
}
