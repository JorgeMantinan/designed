import { afterEach, describe, expect, it, beforeEach, vi } from 'vitest';

import { clientIp, rateLimit, rateLimitShared, resetRateLimits } from './rate-limit';

const OPTIONS = { windowMs: 60_000, max: 3 };

describe('clientIp', () => {
  const request = (headers: Record<string, string>): Request =>
    new Request('http://localhost', { headers });

  it('confía primero en x-real-ip (la fija el proxy inverso de confianza)', () => {
    // Vercel escribe esta cabecera con el IP real: un solo salto, sin cadena.
    expect(clientIp(request({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2');
    // Con ambas cabeceras (como Vercel), manda la del proxy.
    expect(clientIp(request({ 'x-real-ip': '198.51.100.2', 'x-forwarded-for': '1.2.3.4' }))).toBe(
      '198.51.100.2',
    );
  });

  it('toma la ÚLTIMA IP de X-Forwarded-For (la primera la controla el cliente)', () => {
    // Cada proxy añade al final el peer que recibió: la última es la real.
    expect(clientIp(request({ 'x-forwarded-for': '1.2.3.4, 10.0.0.7' }))).toBe('10.0.0.7');
    // Spoof: prependar una IP falsa ya no cambia la clave del rate limit.
    expect(clientIp(request({ 'x-forwarded-for': 'evil, 203.0.113.9, 10.0.0.7' }))).toBe(
      '10.0.0.7',
    );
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

describe('rateLimitShared', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetRateLimits();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_URL;
    delete process.env.KV_REST_TOKEN;
  });

  it('sin Redis configurado usa el contador local', async () => {
    expect(await rateLimitShared('shared-a', OPTIONS, 1_000)).toBe(true);
    expect(await rateLimitShared('shared-a', OPTIONS, 1_001)).toBe(true);
    expect(await rateLimitShared('shared-a', OPTIONS, 1_002)).toBe(true);
    expect(await rateLimitShared('shared-a', OPTIONS, 1_003)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con Redis hace INCR+EXPIRE y respeta el máximo', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.net';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secreto';

    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 2 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 4 }]), { status: 200 }));

    expect(await rateLimitShared('shared-b', OPTIONS)).toBe(true);
    expect(await rateLimitShared('shared-b', OPTIONS)).toBe(false);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://redis.example.net');
    expect(init.headers).toMatchObject({ authorization: 'Bearer secreto' });
    expect(JSON.parse(String(init.body))).toEqual([
      ['INCR', 'shared-b'],
      ['EXPIRE', 'shared-b', 60],
    ]);
  });

  it('si Redis falla, cae al contador local en lugar de bloquear', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.net';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secreto';
    fetchMock.mockRejectedValue(new Error('redis caído'));

    expect(await rateLimitShared('shared-c', OPTIONS, 1_000)).toBe(true);
    expect(await rateLimitShared('shared-c', OPTIONS, 1_001)).toBe(true);
    expect(await rateLimitShared('shared-c', OPTIONS, 1_002)).toBe(true);
    expect(await rateLimitShared('shared-c', OPTIONS, 1_003)).toBe(false);
  });
});
