'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './TiltCard.module.scss';

export interface TiltCardProps {
  id?: string;
  image?: string;
  alt?: string;
  title: string;
  text: string;
  href?: string;
  /** How far the card leans toward the pointer (0.2-1, scaled to 12°). */
  intensity?: number;
  animation?: AnimationInput;
  className?: string;
}

/**
 * Card that leans toward the pointer in 3D. The effect writes
 * `--tilt-x/--tilt-y` directly on the DOM (no setState): without a pointer
 * or without JS (plain HTML export) the variables never appear and the card
 * stays flat. prefers-reduced-motion freezes it.
 */
export function TiltCard({
  id,
  image,
  alt = '',
  title,
  text,
  href,
  intensity = 0.6,
  animation,
  className,
}: TiltCardProps) {
  const ref = useRef<HTMLElement>(null);
  const motion = useMotion(animation, ref);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const max = 12 * intensity;
    const onMove = (event: PointerEvent): void => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      element.style.setProperty('--tilt-x', `${(-y * max * 2).toFixed(2)}deg`);
      element.style.setProperty('--tilt-y', `${(x * max * 2).toFixed(2)}deg`);
    };
    const onLeave = (): void => {
      element.style.setProperty('--tilt-x', '0deg');
      element.style.setProperty('--tilt-y', '0deg');
    };
    element.addEventListener('pointermove', onMove, { passive: true });
    element.addEventListener('pointerleave', onLeave);
    return () => {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
    };
  }, [intensity]);

  const inner = (
    <>
      {image && <img className={s.image} src={image} alt={alt} loading="lazy" />}
      <h3 className={s.title}>{title}</h3>
      <p className={s.text}>{text}</p>
    </>
  );

  return (
    <article
      id={id}
      ref={ref}
      className={cx(s.card, motion.className, className)}
      style={motion.style}
      data-hover={motion.hoverType}
    >
      {inner}
      {href && <a className={s.stretched} href={href} aria-label={title} tabIndex={-1} />}
    </article>
  );
}
