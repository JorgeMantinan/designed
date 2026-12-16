import { cx } from '../cx';

import s from './Figure.module.scss';

export interface FigureProps {
  id?: string;
  src: string;
  alt?: string;
  caption?: string;
  ratio?: 'auto' | '1:1' | '4:3' | '16:9' | '3:4' | '21:9';
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
  className?: string;
}

/** Image with a caption (figure/figcaption semantics). */
export function Figure({
  id,
  src,
  alt = '',
  caption,
  ratio = '4:3',
  radius = 'md',
  className,
}: FigureProps) {
  return (
    <figure id={id} className={cx(s.figure, className)}>
      <span
        className={cx(s.frame, s[`ratio-${ratio.replace(':', 'x')}`])}
        style={{ borderRadius: `var(--radius-${radius})` }}
      >
        <img src={src} alt={alt} loading="lazy" />
      </span>
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  );
}
