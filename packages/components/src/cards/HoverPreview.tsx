'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef, useState } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './HoverPreview.module.scss';

export interface PreviewItem {
  label: string;
  href?: string;
  image: string;
  hint?: string;
}

export interface HoverPreviewProps {
  id?: string;
  items: PreviewItem[];
  animation?: AnimationInput;
  className?: string;
}

/**
 * Lista con vista previa flotante: al pasar (o enfocar con el tabulador)
 * por un enlace, aparece su imagen en una caja que sigue verticalmente al
 * puntero (`--preview-y`, posición absoluta dentro del componente).
 */
export function HoverPreview({ id, items, animation, className }: HoverPreviewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion(animation, ref);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onMove = (event: PointerEvent): void => {
      const rect = element.getBoundingClientRect();
      element.style.setProperty('--preview-y', `${Math.round(event.clientY - rect.top)}px`);
    };
    element.addEventListener('pointermove', onMove, { passive: true });
    return () => element.removeEventListener('pointermove', onMove);
  }, []);

  const item = active !== null ? items[active] : undefined;

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      style={motion.style}
      data-hover={motion.hoverType}
      data-active={active ?? undefined}
    >
      <ul className={s.list}>
        {items.map((entry, index) => (
          <li key={`${entry.label}-${index}`}>
            <a
              className={cx(s.row, active === index && s.rowActive)}
              href={entry.href ?? '#'}
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive((current) => (current === index ? null : current))}
              onFocus={() => setActive(index)}
              onBlur={() => setActive((current) => (current === index ? null : current))}
            >
              <span className={s.label}>{entry.label}</span>
              {entry.hint && <span className={s.hint}>{entry.hint}</span>}
              <span className={s.arrow} aria-hidden="true">
                →
              </span>
            </a>
          </li>
        ))}
      </ul>
      {item && (
        <div className={s.preview} aria-hidden="true">
          <img className={s.previewImage} src={item.image} alt="" loading="lazy" />
        </div>
      )}
    </div>
  );
}
