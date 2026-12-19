import { useState, type ReactNode } from 'react';

import type { ComponentSpec } from '@designed/schema';

import { cx } from '../cx';

import s from './CardCarousel.module.scss';

export interface CardCarouselProps {
  id?: string;
  items: ComponentSpec[];
  /** Renderiza cada slide: lo pasa el `SpecRenderer` (evita un import circular). */
  renderChild: (child: ComponentSpec) => ReactNode;
  className?: string;
}

/**
 * Carousel of cards with prev/next buttons and dots (React state — works
 * in the Vite export). The plain-HTML export stacks the slides instead,
 * since there is no JavaScript there.
 */
export function CardCarousel({ id, items, renderChild, className }: CardCarouselProps) {
  const [index, setIndex] = useState(0);
  const total = items.length;
  const go = (next: number): void => setIndex((next + total) % total);

  return (
    <div id={id} className={cx(s.wrap, className)}>
      <div className={s.viewport}>
        <div className={s.track} style={{ transform: `translateX(-${index * 100}%)` }}>
          {items.map((item, position) => (
            <div key={item.id} className={s.slide} aria-hidden={position !== index}>
              {renderChild(item)}
            </div>
          ))}
        </div>
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            className={cx(s.arrow, s.prev)}
            onClick={() => go(index - 1)}
            aria-label="Tarjeta anterior"
          >
            ‹
          </button>
          <button
            type="button"
            className={cx(s.arrow, s.next)}
            onClick={() => go(index + 1)}
            aria-label="Tarjeta siguiente"
          >
            ›
          </button>
          <div className={s.dots}>
            {items.map((item, position) => (
              <button
                key={item.id}
                type="button"
                className={cx(s.dot, position === index && s.dotActive)}
                onClick={() => go(position)}
                aria-label={`Ir a la tarjeta ${position + 1}`}
                aria-current={position === index}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
