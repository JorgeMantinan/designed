'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef, useState } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './FrameSequence.module.scss';

export interface FrameSequenceProps {
  id?: string;
  /** Ordered frames of the scroll-driven film (2-30 images). */
  frames: { src: string }[];
  /** Scroll length in viewport heights (2-8): taller = slower. */
  scrollLength?: number;
  label?: string;
  animation?: AnimationInput;
  className?: string;
}

/**
 * Película con scroll (estilo Higgsfield/Apple): un escenario sticky
 * ocupa la pantalla y el scroll del contenedor avanza o rebobina entre
 * los fotogramas (`data-index` refleja el actual).
 *
 * Sin JS (HTML plano) o con prefers-reduced-motion se queda en el primer
 * fotograma; el emisor HTML plano fuerza el primero visible.
 */
export function FrameSequence({
  id,
  frames,
  scrollLength = 4,
  label,
  animation,
  className,
}: FrameSequenceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const motion = useMotion(animation, stageRef);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || frames.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Contenedor con scroll (el preview scrollea dentro de .previewArea).
    let scroller: Element | Window = window;
    let node = root.parentElement;
    while (node) {
      const overflowY = getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        scroller = node;
        break;
      }
      node = node.parentElement;
    }

    let ticking = false;
    const update = (): void => {
      ticking = false;
      const rect = root.getBoundingClientRect();
      const viewport = window.innerHeight;
      const range = rect.height - viewport;
      if (range <= 0) {
        setIndex(0);
        return;
      }
      const progress = Math.min(1, Math.max(0, -rect.top / range));
      const next = Math.round(progress * (frames.length - 1));
      setIndex((current) => (current === next ? current : next));
    };
    const onScroll = (): void => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [frames.length]);

  return (
    <div
      id={id}
      ref={rootRef}
      className={cx(s.seq, className)}
      style={{ height: `${scrollLength * 100}vh` }}
      data-index={index}
    >
      <div ref={stageRef} className={cx(s.stage, motion.className)} style={motion.style}>
        {frames.map((frame, i) => (
          <img
            key={`${frame.src}-${i}`}
            className={s.frame}
            src={frame.src}
            alt=""
            loading={i === 0 ? 'eager' : 'lazy'}
            style={{ opacity: i === index ? 1 : 0 }}
          />
        ))}
        {label && <figcaption className={s.caption}>{label}</figcaption>}
      </div>
    </div>
  );
}
