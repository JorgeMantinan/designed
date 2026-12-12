'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './Stat.module.scss';

export interface StatProps {
  id?: string;
  value: string;
  label: string;
  suffix?: string;
  animation?: AnimationInput;
  className?: string;
}

/** Extrae el número inicial del valor ('49%', '4.9', '1'…) o null. */
function parseValue(value: string): { start: number; decimals: number } | null {
  const match = /^(\d+(?:[.,]\d+)?)/.exec(value);
  if (!match) return null;
  const raw = match[1]!;
  const decimals = /[.,]/.test(raw) ? raw.split(/[.,]/)[1]!.length : 0;
  return { start: Number(raw.replace(',', '.')), decimals };
}

/**
 * Big number with label (counters section).
 *
 * El markup inicial lleva el valor FINAL (SSR y no-JS lo ven correcto); en el
 * navegador el número se rebobina a 0 y sube con easing durante ~0,9s. La
 * animación escribe directamente en el DOM (sin setState dentro del effect,
 * según react-hooks/set-state-in-effect) y respeta prefers-reduced-motion.
 */
export function Stat({ id, value, label, suffix, animation, className }: StatProps) {
  const ref = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const motion = useMotion(animation, ref);

  useEffect(() => {
    const target = parseValue(value);
    if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const write = (current: number): void => {
      const element = numberRef.current;
      if (!element) return;
      const text =
        target.decimals > 0 ? current.toFixed(target.decimals) : String(Math.round(current));
      element.textContent = value.replace(/^(\d+(?:[.,]\d+)?)/, text);
    };

    let frame = 0;
    const startedAt = performance.now();
    const duration = 900;
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;
      write(target.start * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.stat, motion.className, className)}
      data-hover={motion.hoverType}
      style={motion.style}
    >
      <p className={s.value}>
        <span ref={numberRef}>{value}</span>
        {suffix && <span className={s.suffix}>{suffix}</span>}
      </p>
      <p className={s.label}>{label}</p>
    </div>
  );
}
