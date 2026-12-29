import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetRateLimits } from '../../../lib/rate-limit';
import { POST } from './route';

function assistantRequest(message: unknown): Request {
  return new Request('http://localhost/api/assistant', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' },
    body: JSON.stringify({ message }),
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  resetRateLimits();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  // Sin clave: el endpoint debe responder503 con guía.
  vi.stubEnv('ASSISTANT_API_KEY', '');
  vi.stubEnv('TRANSLATE_API_KEY', '');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('POST /api/assistant', () => {
  it('rechaza cuerpos inválidos antes de mirar la configuración', async () => {
    expect((await POST(assistantRequest(undefined))).status).toBe(400);
    expect((await POST(assistantRequest('hola'))).status).toBe(503); // válido: sin clave
    expect((await POST(assistantRequest('h'))).status).toBe(400); // <3 caracteres
    expect((await POST(assistantRequest('x'.repeat(601)))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('responde503 con instrucciones si no hay clave', async () => {
    const response = await POST(assistantRequest('Una web para mi cafetería'));

    expect(response.status).toBe(503);
    const payload = (await response.json()) as { errors: string[]; hint?: string };
    // Mensaje amable para el usuario; el detalle técnico en `hint`.
    expect(payload.errors[0]).toContain('no está disponible');
    expect(payload.hint).toContain('ASSISTANT_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aplica rate limit por IP (4/min)', async () => {
    vi.stubEnv('ASSISTANT_API_KEY', 'test-key');
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              { message: { content: JSON.stringify({ reply: 'Propuesta.', templateId: null }) } },
            ],
          }),
          { status: 200 },
        ),
    );

    for (let hit = 0; hit < 4; hit += 1) {
      expect((await POST(assistantRequest('Una web para mi cafetería'))).status, String(hit)).toBe(
        200,
      );
    }
    const blocked = await POST(assistantRequest('Una web para mi cafetería'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('60');
  });

  it('devuelve502 si el proveedor falla o responde con error', async () => {
    vi.stubEnv('ASSISTANT_API_KEY', 'test-key');

    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    expect((await POST(assistantRequest('Una web para mi cafetería'))).status).toBe(502);

    fetchMock.mockResolvedValueOnce(new Response('rate limited', { status: 429 }));
    expect((await POST(assistantRequest('Una web para mi cafetería'))).status).toBe(502);
  });

  it('devuelve502 si la respuesta del proveedor no es una receta válida', async () => {
    vi.stubEnv('ASSISTANT_API_KEY', 'test-key');
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'no soy json' } }] }), {
        status: 200,
      }),
    );

    const response = await POST(assistantRequest('Una web para mi cafetería'));
    expect(response.status).toBe(502);
  });

  it('devuelve la receta validada (ids inventados → null)', async () => {
    vi.stubEnv('ASSISTANT_API_KEY', 'test-key');
    const content = JSON.stringify({
      reply: 'Elijo la landing clásica con estilo cyberpunk.',
      templateId: 'landing-clasica',
      paletteId: 'paleta-inventada',
      style: 'cyberpunk',
      lighting: 'no-existe',
    });
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 }),
    );

    const response = await POST(assistantRequest('Una web tecnológica y oscura'));
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      reply: string;
      templateId: string | null;
      paletteId: string | null;
      style: string | null;
      lighting: string | null;
    };
    expect(payload.templateId).toBe('landing-clasica');
    expect(payload.paletteId).toBeNull();
    expect(payload.style).toBe('cyberpunk');
    expect(payload.lighting).toBeNull();

    // El prompt enviado al proveedor lleva el catálogo y la petición.
    const body = fetchMock.mock.calls[0]?.[1]?.body as string;
    expect(body).toContain('landing-clasica');
    expect(body).toContain('Una web tecnológica y oscura');
  });
});
