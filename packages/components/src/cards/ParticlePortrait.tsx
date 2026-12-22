'use client';

import { useMotion } from '@designed/animations';
import { useEffect, useRef, useState } from 'react';
import type { AnimationInput } from '@designed/schema';
import { cx } from '../cx';

import s from './ParticlePortrait.module.scss';

export interface ParticlePortraitProps {
  id?: string;
  src: string;
  alt?: string;
  /** Particle budget (300-4000). */
  density?: number;
  animation?: AnimationInput;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Retrato de partículas: la imagen se dibuja como partículas de colores
 * que tiemblan y se apartan del puntero. La imagen base queda debajo y se
 * oculta cuando el canvas está listo; si el muestreo falla (CORS) o hay
 * prefers-reduced-motion, se queda la imagen normal.
 */
export function ParticlePortrait({
  id,
  src,
  alt = '',
  density = 1500,
  animation,
  className,
}: ParticlePortraitProps) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const motion = useMotion(animation, ref);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let frame = 0;
    let particles: Particle[] = [];
    let size = 4;
    const pointer = { x: -9999, y: -9999 };

    const resize = (): void => {
      const rect = host.getBoundingClientRect();
      const width = Math.max(rect.width, 1);
      const height = Math.max(rect.height, 1);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = Math.max(1.5, width / 90);
    };

    const draw = (time: number): void => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i];
        if (!particle) continue;
        let px = particle.x * width;
        let py = particle.y * height;

        // Temblor fino + repulsión del puntero.
        px += Math.sin(time / 700 + i) * 1.4;
        py += Math.cos(time / 620 + i * 1.3) * 1.4;
        const dx = px - pointer.x;
        const dy = py - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 70 && distance > 0.01) {
          const push = (70 - distance) / 70;
          px += (dx / distance) * push * 18;
          py += (dy / distance) * push * 18;
        }

        context.fillStyle = `rgb(${particle.r} ${particle.g} ${particle.b})`;
        context.fillRect(px, py, size, size);
      }

      frame = requestAnimationFrame(draw);
    };

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (cancelled) return;
      try {
        // Muestreo a baja resolución para no recorrer megapíxeles.
        const sampleWidth = 160;
        const sampleHeight =
          Math.max(1, Math.round((sampleWidth * image.naturalHeight) / image.naturalWidth)) || 160;
        const offscreen = document.createElement('canvas');
        offscreen.width = sampleWidth;
        offscreen.height = sampleHeight;
        const offscreenContext = offscreen.getContext('2d');
        if (!offscreenContext) return;
        offscreenContext.drawImage(image, 0, 0, sampleWidth, sampleHeight);
        const data = offscreenContext.getImageData(0, 0, sampleWidth, sampleHeight).data;

        const budget = Math.min(Math.max(density, 300), 4000);
        const step = Math.max(1, Math.floor((sampleWidth * sampleHeight) / budget));
        particles = [];
        for (let p = 0; p < sampleWidth * sampleHeight; p += step) {
          const offset = p * 4;
          const alpha = data[offset + 3] ?? 0;
          if (alpha < 40) continue;
          if (Math.random() > 0.85) continue;
          particles.push({
            x: (p % sampleWidth) / sampleWidth,
            y: Math.floor(p / sampleWidth) / sampleHeight,
            r: data[offset] ?? 0,
            g: data[offset + 1] ?? 0,
            b: data[offset + 2] ?? 0,
          });
        }
        if (particles.length === 0) return;

        resize();
        setReady(true);
        frame = requestAnimationFrame(draw);
      } catch {
        // Sin muestreo posible (CORS): la imagen base se queda visible.
      }
    };
    image.src = src;

    const onPointerMove = (event: PointerEvent): void => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const onPointerLeave = (): void => {
      pointer.x = -9999;
      pointer.y = -9999;
    };
    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave);

    const observer = new ResizeObserver(() => resize());
    observer.observe(host);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [src, density]);

  return (
    <div
      id={id}
      ref={ref}
      className={cx(s.wrap, motion.className, className)}
      style={motion.style}
      data-hover={motion.hoverType}
    >
      {/* La imagen base NO lleva crossOrigin: debe renderizarse aunque el
          servidor no envíe CORS (el muestreo usa otra instancia aparte). */}
      <img className={cx(s.image, ready && s.imageHidden)} src={src} alt={alt} loading="lazy" />
      <canvas ref={canvasRef} className={s.canvas} aria-hidden="true" />
    </div>
  );
}
