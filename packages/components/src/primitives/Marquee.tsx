import type { CSSProperties } from 'react';

import { cx } from '../cx';

import s from './Marquee.module.scss';

export interface MarqueeProps {
  id?: string;
  text: string;
  /** Seconds for one full cycle (smaller = faster). */
  speed?: number;
  className?: string;
}

/**
 * Infinite CSS marquee WITHOUT JavaScript: a track with two identical
 * copies slides left forever; `prefers-reduced-motion` freezes it (global
 * rule) so the text simply stays visible.
 */
export function Marquee({ id, text, speed = 20, className }: MarqueeProps) {
  return (
    <div
      id={id}
      className={cx(s.marquee, className)}
      style={{ '--marquee-duration': `${speed}s` } as CSSProperties}
    >
      <div className={s.track}>
        <span className={s.item}>{text}</span>
        <span className={s.item} aria-hidden="true">
          {text}
        </span>
      </div>
    </div>
  );
}
