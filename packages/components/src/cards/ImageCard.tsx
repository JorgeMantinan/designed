import { cx } from '../cx';

import s from './ImageCard.module.scss';

export interface ImageCardProps {
  id?: string;
  image: string;
  title: string;
  text?: string;
  badge?: string;
  href?: string;
  ratio?: '1:1' | '4:3' | '16:9' | '3:4';
  className?: string;
}

/** Image card: photo on top, title and text underneath. */
export function ImageCard({
  id,
  image,
  title,
  text,
  badge,
  href,
  ratio = '4:3',
  className,
}: ImageCardProps) {
  const heading = href ? (
    <a className={s.titleLink} href={href}>
      {title}
    </a>
  ) : (
    title
  );

  return (
    <article id={id} className={cx(s.card, className)}>
      <span className={cx(s.media, s[`ratio-${ratio.replace(':', 'x')}`])}>
        <img src={image} alt="" loading="lazy" />
        {badge && <span className={s.badge}>{badge}</span>}
      </span>
      <div className={s.body}>
        <h3 className={s.title}>{heading}</h3>
        {text && <p className={s.text}>{text}</p>}
      </div>
    </article>
  );
}
