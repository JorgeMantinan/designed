import type { CSSProperties } from 'react';

import { cx } from '../cx';

import s from './Divider.module.scss';

export interface DividerProps {
  id?: string;
  thicknessPx?: number;
  style?: 'solid' | 'dashed' | 'dotted' | 'double' | 'gradient' | 'wave';
  color?: string;
  animated?: boolean;
  className?: string;
}

/** Path de periodo360 (4 periodos) para que el bucle de animación case. */
const WAVE_PATH =
  'M0 30 Q 90 6 180 30 T 360 30 T 540 30 T 720 30 T 900 30 T 1080 30 T 1260 30 T 1440 30';

/**
 * Horizontal rule separating blocks (solid/dashed/dotted/double/gradient)
 * and an SVG wave for section breaks. An `<hr>` cannot hold children, so
 * the wave renders as a `role="separator"` div with an inline `<svg>`.
 */
export function Divider({
  id,
  thicknessPx = 1,
  style = 'solid',
  color,
  animated = false,
  className,
}: DividerProps) {
  if (style === 'wave') {
    const stroke = Math.min(10, Math.max(1, thicknessPx));
    return (
      <div
        id={id}
        role="separator"
        aria-orientation="horizontal"
        className={cx(s.divider, s.wave, animated && s.waveAnimated, className)}
        style={
          {
            height: `${Math.max(stroke * 4, 20)}px`,
            '--divider-color': color,
          } as CSSProperties
        }
      >
        <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
          <path
            d={WAVE_PATH}
            fill="none"
            stroke="var(--divider-color, currentColor)"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <hr
      id={id}
      className={cx(s.divider, style !== 'solid' && s[style], animated && s.animated, className)}
      style={
        {
          height: `${style === 'double' ? thicknessPx * 2 + 2 : thicknessPx}px`,
          '--divider-color': color,
          '--divider-thickness': `${thicknessPx}px`,
        } as CSSProperties
      }
    />
  );
}
