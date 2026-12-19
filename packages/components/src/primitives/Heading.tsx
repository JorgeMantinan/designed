'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './Heading.module.scss';

export interface HeadingProps {
  id?: string;
  /** HTML level 1-6 (schema enforces the range). */
  level?: number;
  text: string;
  size?: 'display' | 'xl' | 'lg' | 'md' | 'sm';
  align?: 'left' | 'center' | 'right';
  tone?: 'default' | 'primary' | 'muted' | 'inverse';
  /** Custom text color; overrides the tone. */
  color?: string;
  animation?: AnimationInput;
  className?: string;
}

const TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

/**
 * Pure slice of the text visible after `elapsedMs` of typing (the typewriter
 * entrance drives it from a timer; exposed for unit tests).
 */
export function typewriterSlice(text: string, elapsedMs: number, durationMs: number): string {
  if (durationMs <= 0 || elapsedMs >= durationMs) return text;
  if (elapsedMs <= 0) return '';
  return text.slice(0, Math.floor((elapsedMs / durationMs) * text.length));
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Semantic heading with independent visual size, tone and motion. */
export function Heading({
  id,
  level = 2,
  text,
  size,
  align = 'left',
  tone = 'default',
  color,
  animation,
  className,
}: HeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const motion = useMotion(animation, ref);
  const index = Math.min(Math.max(level, 1), 6) - 1;
  const Tag = TAGS[index] ?? 'h2';

  // ── Typewriter (JS): el texto se escribe carácter a carácter al revelar ────
  // El contenido completo está en el HTML del servidor (SEO); en el cliente se
  // vacía mientras no se reveala y se escribe con `durationMs` de duración.
  // Sin JS (HTML plano, Astro...) el efecto no existe y el texto sale entero.
  const entrance = animation?.entrance;
  const isTypewriter = entrance?.type === 'typewriter';
  const twDuration = entrance?.durationMs;
  const twDelay = entrance?.delayMs;
  const revealed = motion.revealed;

  useEffect(() => {
    const element = ref.current;
    if (!element || !isTypewriter) return;
    if (prefersReducedMotion()) {
      element.textContent = text;
      return;
    }
    if (!revealed) {
      // Oculto hasta que el observer lo reveala: sin texto no hay destello.
      element.textContent = '';
      element.removeAttribute('data-typing');
      return;
    }
    if (text.length === 0) return;

    const duration = twDuration ?? 600;
    const delay = twDelay ?? 0;
    let timer = 0;
    element.textContent = '';
    const startTyping = (): void => {
      element.setAttribute('data-typing', '');
      const step = Math.max(16, duration / text.length);
      let shown = 0;
      const tick = (): void => {
        shown += 1;
        const visible = typewriterSlice(text, shown * step, duration);
        element.textContent = visible;
        if (visible.length < text.length) {
          timer = window.setTimeout(tick, step);
        } else {
          element.removeAttribute('data-typing');
        }
      };
      timer = window.setTimeout(tick, step);
    };
    timer = window.setTimeout(startTyping, delay);

    return () => {
      window.clearTimeout(timer);
      element.removeAttribute('data-typing');
      element.textContent = text;
    };
  }, [isTypewriter, revealed, text, twDuration, twDelay]);

  return (
    <Tag
      id={id}
      ref={ref}
      className={cx(
        s.heading,
        s[`lv${index + 1}`],
        size && s[size],
        s[tone],
        s[align],
        motion.className,
        className,
      )}
      data-hover={motion.hoverType}
      style={{ color, ...motion.style }}
    >
      {text}
    </Tag>
  );
}
