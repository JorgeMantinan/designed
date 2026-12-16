import type { CSSProperties } from 'react';

import { cx } from '../cx';

import s from './Masonry.module.scss';

export interface MasonryImage {
  src: string;
  alt?: string;
}

export interface MasonryProps {
  id?: string;
  images: MasonryImage[];
  columns?: '2' | '3' | '4';
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
  className?: string;
}

/**
 * Pinterest-style gallery with CSS multi-columns (no JavaScript): images
 * flow down each column keeping their natural height.
 */
export function Masonry({ id, images, columns = '3', radius = 'md', className }: MasonryProps) {
  return (
    <div
      id={id}
      className={cx(s.masonry, s[`cols-${columns}`], className)}
      style={{ '--masonry-radius': `var(--radius-${radius})` } as CSSProperties}
    >
      {images.map((image, index) => (
        <img
          key={`${image.src}-${index}`}
          className={s.item}
          src={image.src}
          alt={image.alt ?? ''}
          loading="lazy"
        />
      ))}
    </div>
  );
}
