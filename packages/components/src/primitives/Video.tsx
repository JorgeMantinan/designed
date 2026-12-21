'use client';

import { useEffect, useRef } from 'react';

import { cx } from '../cx';

import s from './Video.module.scss';

export interface VideoProps {
  id?: string;
  src: string;
  poster?: string;
  controls?: boolean;
  label?: string;
  /** Scroll-scrub: el scroll mueve el tiempo del vídeo (0 = entra, 1 = sale). */
  scrub?: boolean;
  className?: string;
}

/**
 * Progreso de scroll-scrub:0 cuando el elemento está por entrar en el
 * viewport y1 cuando ha salido por completo. Puro, para poderlo testear.
 */
export function scrubProgress(top: number, height: number, viewport: number): number {
  const total = viewport + height;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (viewport - top) / total));
}

/**
 * Native HTML5 video player: no JavaScript, no third-party embeds — the
 * exported site plays a self-hosted MP4/WebM with the browser controls.
 *
 * Con `scrub` (el "scroll-cámara" estilo Higgsfield): el scroll del
 * contenedor mueve `currentTime` — la cámara avanza al bajar y rebobina al
 * subir. Sin puntero, sin JS o con prefers-reduced-motion, el vídeo se
 * queda en su primer fotograma y se reproduce con los controles.
 */
export function Video({
  id,
  src,
  poster,
  controls = true,
  label,
  scrub = false,
  className,
}: VideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !scrub) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Contenedor con scroll (el preview scrollea dentro de .previewArea);
    // si no lo tiene, el documento.
    let scroller: Element | Window = window;
    let node = video.parentElement;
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
      const rect = video.getBoundingClientRect();
      const progress = scrubProgress(rect.top, rect.height, window.innerHeight);
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const time = progress * duration;
      // Umbral pequeño: evita seeks inútiles en cada frame de scroll.
      if (Math.abs(video.currentTime - time) > 0.04) video.currentTime = time;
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
  }, [scrub]);

  return (
    <figure id={id} className={cx(s.wrap, className)} data-scrub={scrub || undefined}>
      <video
        ref={videoRef}
        className={s.video}
        src={src}
        poster={poster}
        controls={controls}
        preload="metadata"
      >
        Tu navegador no soporta vídeo HTML5.
      </video>
      {label && <figcaption className={s.caption}>{label}</figcaption>}
    </figure>
  );
}
