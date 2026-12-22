'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import type { CSSProperties } from 'react';
import { cx } from '../cx';

import s from './SpiralGallery.module.scss';

export interface SpiralImage {
  src: string;
  alt?: string;
}

export interface SpiralGalleryProps {
  id?: string;
  images: SpiralImage[];
  animation?: AnimationInput;
  className?: string;
}

/**
 * Galería en espiral: las piezas se esparcen a lo largo de una espiral
 * (posición calculada en el render, sin JS en runtime) y cada una deriva
 * con el puntero a su propia profundidad (la de fuera, más).
 */
export function SpiralGallery({ id, images, animation, className }: SpiralGalleryProps) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion(animation, ref);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const strength = 26;
    const onMove = (event: PointerEvent): void => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      element.style.setProperty('--pointer-x', `${Math.round(x * strength * 2)}px`);
      element.style.setProperty('--pointer-y', `${Math.round(y * strength * 2)}px`);
    };
    const onLeave = (): void => {
      element.style.setProperty('--pointer-x', '0px');
      element.style.setProperty('--pointer-y', '0px');
    };
    element.addEventListener('pointermove', onMove, { passive: true });
    element.addEventListener('pointerleave', onLeave);
    return () => {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const total = images.length;

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      style={motion.style}
      data-hover={motion.hoverType}
    >
      {images.map((image, index) => {
        const t = total <= 1 ? 0 : index / (total - 1);
        const radius = 8 + t * 30;
        const angleDeg = -150 + t * 300;
        const angle = (angleDeg * Math.PI) / 180;
        const left = 50 + radius * Math.cos(angle);
        const top = 50 + radius * Math.sin(angle);
        // Profundidad: las piezas exteriores se mueven más con el puntero.
        const depth = (0.25 + t * 0.75).toFixed(2);
        return (
          <figure
            key={`${image.src}-${index}`}
            className={s.piece}
            style={
              {
                left: `${left.toFixed(2)}%`,
                top: `${top.toFixed(2)}%`,
                '--rot': `${(angleDeg + 90).toFixed(1)}deg`,
                '--depth': depth,
              } as CSSProperties
            }
          >
            <img className={s.image} src={image.src} alt={image.alt ?? ''} loading="lazy" />
          </figure>
        );
      })}
    </div>
  );
}
