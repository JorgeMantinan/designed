'use client';

import { useMotion } from '@designed/animations';
import { useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './Kicker.module.scss';

export interface KickerProps {
  id?: string;
  text: string;
  align?: 'left' | 'center' | 'right';
  tone?: 'default' | 'primary' | 'muted' | 'inverse';
  /** Custom text color; overrides the tone. */
  color?: string;
  animation?: AnimationInput;
  className?: string;
}

/** Small uppercase eyebrow label that introduces a heading. */
export function Kicker({
  id,
  text,
  align = 'left',
  tone = 'primary',
  color,
  animation,
  className,
}: KickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useMotion(animation, ref);

  return (
    <span
      id={id}
      ref={ref}
      className={cx(s.kicker, s[align], s[tone], motion.className, className)}
      data-hover={motion.hoverType}
      style={{ color: color || undefined, ...motion.style }}
    >
      {text}
    </span>
  );
}
