'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import type { CSSProperties } from 'react';
import { cx } from '../cx';

import s from './Collage.module.scss';

export interface CollagePiece {
  src: string;
  alt?: string;
  /** Rotation of the piece in degrees (-20 to 20). */
  rotation?: number;
  /** Parallax depth (0.2-1): how far the piece follows the pointer. */
  depth?: number;
}

export interface CollageProps {
  id?: string;
  images: CollagePiece[];
  animation?: AnimationInput;
  className?: string;
}

/**
 * Photo collage with pointer parallax: cut-out "polaroid" pieces scattered
 * over each other; each one drifts toward the pointer at its own depth.
 *
 * The effect writes `--pointer-x/--pointer-y` straight on the DOM (no
 * setState): without a pointer or without JS (plain HTML export) the
 * variables never appear and the pieces stay in their resting positions.
 */
export function Collage({ id, images, animation, className }: CollageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion(animation, ref);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const strength = 34;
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

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      style={motion.style}
      data-hover={motion.hoverType}
    >
      {images.map((image, index) => (
        <figure
          key={`${image.src}-${index}`}
          className={s.piece}
          style={
            {
              '--rot': `${image.rotation ?? 0}deg`,
              '--depth': String(image.depth ?? 0.6),
            } as CSSProperties
          }
        >
          <img className={s.image} src={image.src} alt={image.alt ?? ''} loading="lazy" />
        </figure>
      ))}
    </div>
  );
}
