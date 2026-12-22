'use client';

import { useMotion } from '@designed/animations';
import { useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import type { CSSProperties } from 'react';
import { cx } from '../cx';

import s from './MediaRibbon.module.scss';

export interface RibbonItem {
  src: string;
  alt?: string;
  /** Render as an autoplaying muted <video> instead of an <img>. */
  video?: boolean;
}

export interface MediaRibbonProps {
  id?: string;
  items: RibbonItem[];
  /** Loop speed multiplier (0.2 slow … 2 fast). */
  speed?: number;
  animation?: AnimationInput;
  className?: string;
}

/**
 * Cinta de imágenes y vídeos en bucle infinito (marquee de medios): la
 * pista duplica los ítems y hace `translateX(-50%)` — CSS puro, funciona
 * también en el HTML plano. Al pasar el ratón se pausa.
 */
export function MediaRibbon({ id, items, speed = 1, animation, className }: MediaRibbonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion(animation, ref);
  const duration = `${Math.round(28 / Math.min(Math.max(speed, 0.2), 2))}s`;

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      style={{ '--ribbon-duration': duration, ...motion.style } as CSSProperties}
      data-hover={motion.hoverType}
    >
      <div className={s.track}>
        {[...items, ...items].map((item, index) => {
          const duplicate = index >= items.length;
          return item.video ? (
            <video
              key={`${item.src}-${index}`}
              className={s.item}
              src={item.src}
              muted
              loop
              playsInline
              autoPlay
              aria-hidden={duplicate || undefined}
            />
          ) : (
            <img
              key={`${item.src}-${index}`}
              className={s.item}
              src={item.src}
              alt={duplicate ? '' : (item.alt ?? '')}
              loading="lazy"
            />
          );
        })}
      </div>
    </div>
  );
}
