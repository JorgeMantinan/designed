import { describe, expect, it, beforeEach } from 'vitest';

import { clientIp, rateLimit, resetRateLimits } from './rate-limit';

const OPTIONS = { windowMs: 60_000, max: 3 };

describe('clientIp', () => {
  const request = (headers: Record<string, string>): Request =>
    new Request('http://localhost', { headers });

  it('toma la ÚLTIMA IP de X-Forwarded-For (la primera la controla el cliente)', () => {
    // Cada proxy añade al final el peer que recibió: la última es la real.
    expect(clientIp(request({ 'x-forwarded-for': '1.2.3.4, 10.0.0.7' }))).toBe('10.0.0.7');
    // Spoof: prependar una IP falsa ya no cambia la clave del rate limit.
    expect(clientIp(request({ 'x-forwarded-for': 'evil, 203.0.113.9, 10.0.0.7' }))).toBe(
      '10.0.0.7',
    );
    expect(clientIp(request({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2');
    expect(clientIp(request({}))).toBe('local');
    expect(clientIp(request({ 'x-forwarded-for': ' , ' }))).toBe('local');
  });
});

describe('rateLimit', () => {
  beforeEach(() => resetRateLimits());

  it('permite hasta max hits dentro de la ventana', () => {
    expect(rateLimit('ip-a', OPTIONS, 1_000)).toBe(true);
    expect(rateLimit('ip-a', OPTIONS, 1_001)).toBe(true);
    expect(rateLimit('ip-a', OPTIONS, 1_002)).toBe(true);
    // Cuarto intento dentro de la ventana → bloqueado.
    expect(rateLimit('ip-a', OPTIONS, 1_003)).toBe(false);
  });

  it('la ventana se desliza: tras expirar vuelve a permitir', () => {
    expect(rateLimit('ip-b', OPTIONS, 1_000)).toBe(true);
    expect(rateLimit('ip-b', OPTIONS, 1_001)).toBe(true);
    expect(rateLimit('ip-b', OPTIONS, 1_002)).toBe(true);
    expect(rateLimit('ip-b', OPTIONS, 1_003)).toBe(false);

    // Fuera de la ventana (60s después del primer hit).
    expect(rateLimit('ip-b', OPTIONS, 61_001)).toBe(true);
  });

  it('las claves son independientes', () => {
    expect(rateLimit('ip-c', OPTIONS, 1_000)).toBe(true);
    expect(rateLimit('ip-c', OPTIONS, 1_001)).toBe(true);
    expect(rateLimit('ip-c', OPTIONS, 1_002)).toBe(true);
    expect(rateLimit('ip-c', OPTIONS, 1_003)).toBe(false);
    expect(rateLimit('ip-d', OPTIONS, 1_003)).toBe(true);
  });
});
