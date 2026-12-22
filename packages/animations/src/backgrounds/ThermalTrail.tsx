import { useCallback, useEffect, useRef } from 'react';

import type { EffectProps } from './InteractiveBackground';
import { effectVars, useHostPointer } from './InteractiveBackground';

import s from './backgrounds.module.scss';

interface HeatPoint {
  x: number;
  y: number;
  /** Vida restante0..1: al llegar a0 el punto se enfría y desaparece. */
  life: number;
  size: number;
}

/**
 * Thermal trail: el puntero deja un rastro de calor — puntos calientes que
 * se enfrían (se encogen y se atenúan) detrás del cursor. Canvas puro con
 * composición aditiva (`lighter`) para que el núcleo brille.
 */
export function ThermalTrail({ effect, hostRef }: EffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trail = useRef<HeatPoint[]>([]);

  const track = useCallback((x: number, y: number, rect: DOMRect) => {
    const localX = x - rect.left;
    const localY = y - rect.top;
    const points = trail.current;
    const previous = points[points.length - 1];
    // Un punto solo con movimiento real (sin spam mientras se está quieto).
    if (previous && Math.hypot(localX - previous.x, localY - previous.y) < 8) return;
    if (points.length > 160) points.shift();
    points.push({ x: localX, y: localY, life: 1, size: 26 + Math.random() * 14 });
  }, []);
  useHostPointer(hostRef, track);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color =
      effect.effectColor?.trim() ||
      getComputedStyle(canvas).getPropertyValue('--color-primary').trim() ||
      '#6c5ce7';
    const speed = Math.max(effect.speed, 0.05);

    let width = 1;
    let height = 1;
    let frame = 0;

    const resize = (): void => {
      const rect = host.getBoundingClientRect();
      width = Math.max(rect.width, 1);
      height = Math.max(rect.height, 1);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (): void => {
      context.clearRect(0, 0, width, height);
      const points = trail.current;

      for (let i = points.length - 1; i >= 0; i -= 1) {
        const point = points[i];
        if (!point) continue;
        point.life -= 0.006 + (1 - speed) * 0.02;
        if (point.life <= 0) {
          points.splice(i, 1);
          continue;
        }

        const radius = point.size * (0.35 + point.life * 0.65);
        const heat = 0.4 + effect.intensity * 0.6;

        // Halo de color (enfriándose).
        context.globalCompositeOperation = 'lighter';
        context.globalAlpha = point.life * 0.35 * heat;
        context.fillStyle = color;
        context.beginPath();
        context.arc(point.x, point.y, radius, 0, Math.PI * 2);
        context.fill();

        // Núcleo caliente (casi blanco).
        context.globalAlpha = point.life * 0.5 * heat;
        context.fillStyle = '#ffffff';
        context.beginPath();
        context.arc(point.x, point.y, radius * 0.4, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';

      if (!reduceMotion) frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    draw();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [effect]);

  return (
    <canvas
      ref={canvasRef}
      className={`${s.layer} ${s.canvas}`}
      data-effect="thermal-trail"
      aria-hidden="true"
      style={effectVars(effect)}
    />
  );
}
