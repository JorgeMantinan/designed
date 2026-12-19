import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetRateLimits } from '../../../lib/rate-limit';
import { POST } from './route';

const PALETTE = {
  primary: '#6C5CE7',
  secondary: '#00CEC9',
  accent: '#FD79A8',
  background: '#FFFFFF',
  surface: '#F5F5F7',
};

const VALID_SPEC = {
  version: 1,
  meta: { name: 'Instalado desde la comunidad' },
  theme: { palette: PALETTE },
  sections: [
    {
      id: 's-comunidad',
      rows: [
        {
          id: 'f-comunidad',
          columns: [
            {
              id: 'c-comunidad',
              components: [{ type: 'heading', id: 'h-comunidad', text: 'Hola' }],
            },
          ],
        },
      ],
    },
  ],
};

function installRequest(url: string): Request {
  return new Request('http://localhost/api/install', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
    body: JSON.stringify({ url }),
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  resetRateLimits();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/install', () => {
  it('descarga un diseño raw válido y lo devuelve parseado', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(VALID_SPEC), {
        status: 200,
        headers: { 'content-type': 'text/plain' },
      }),
    );

    const response = await POST(
      installRequest('https://raw.githubusercontent.com/usuario/repo/main/plantilla.json'),
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as { spec: { meta: { name: string } } };
    expect(payload.spec.meta.name).toBe('Instalado desde la comunidad');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rechaza hosts fuera de la lista blanca sin fetchar nada', async () => {
    const response = await POST(installRequest('https://evil.example.com/plan.json'));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rechaza http, redirecciones y URLs rotas', async () => {
    expect((await POST(installRequest('http://raw.githubusercontent.com/a.json'))).status).toBe(
      400,
    );
    expect((await POST(installRequest('no-es-una-url'))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('devuelve 502 si la descarga falla o responde con error', async () => {
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    const failed = await POST(installRequest('https://raw.githubusercontent.com/u/r/main/a.json'));
    expect(failed.status).toBe(502);

    fetchMock.mockResolvedValueOnce(new Response('no encontrado', { status: 404 }));
    const notFound = await POST(
      installRequest('https://raw.githubusercontent.com/u/r/main/b.json'),
    );
    expect(notFound.status).toBe(502);
  });

  it('devuelve 422 con un archivo que no es JSON ni diseño válido', async () => {
    fetchMock.mockResolvedValueOnce(new Response('esto no es json', { status: 200 }));
    const notJson = await POST(installRequest('https://raw.githubusercontent.com/u/r/a.json'));
    expect(notJson.status).toBe(422);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ version: 1, secciones: [] }), { status: 200 }),
    );
    const notSpec = await POST(installRequest('https://raw.githubusercontent.com/u/r/b.json'));
    expect(notSpec.status).toBe(422);
    const payload = (await notSpec.json()) as { errors: string[] };
    expect(payload.errors.length).toBeGreaterThan(0);
  });

  it('devuelve 413 si el archivo supera el tope de512 KB', async () => {
    fetchMock.mockResolvedValue(
      new Response('x', { status: 200, headers: { 'content-length': String(600 * 1024) } }),
    );

    const response = await POST(installRequest('https://raw.githubusercontent.com/u/r/a.json'));
    expect(response.status).toBe(413);
  });

  it('aplica rate limit por IP (10/min)', async () => {
    // Cada petición recibe una Response nueva (el stream solo se lee una vez).
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify(VALID_SPEC), { status: 200 }),
    );
    const url = 'https://raw.githubusercontent.com/u/r/a.json';

    for (let hit = 0; hit < 10; hit += 1) {
      expect((await POST(installRequest(url))).status, String(hit)).toBe(200);
    }
    const blocked = await POST(installRequest(url));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('60');
  });
});
