import { parseDesignSpec } from '@designed/schema';
import { exampleDesignSpec } from '@designed/schema/fixtures';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDesign, deleteDesign, getDesign, listDesigns, updateDesign } from './github';

const TOKEN = 'ghp_test';

function spec() {
  const parsed = parseDesignSpec(exampleDesignSpec);
  if (!parsed.success) throw new Error(parsed.errors.join('\n'));
  return parsed.data;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('diseños en GitHub (gists como almacén)', () => {
  it('lista solo los gists [designed] que tienen design.json', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json([
          {
            id: 'a1',
            description: '[designed] Mi web',
            updated_at: '2026-12-16T10:00:00Z',
            files: { 'design.json': {} },
          },
          {
            id: 'b2',
            description: '[designed] Sin el fichero',
            updated_at: '2026-12-16T09:00:00Z',
            files: {},
          },
          {
            id: 'c3',
            description: 'otro gist cualquiera',
            updated_at: '2026-12-16T08:00:00Z',
            files: { 'design.json': {} },
          },
        ]),
      ),
    );

    expect(await listDesigns(TOKEN)).toEqual([
      { id: 'a1', name: 'Mi web', updatedAt: '2026-12-16T10:00:00Z' },
    ]);
  });

  it('devuelve lista vacía si GitHub responde error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('rate limited', { status: 403 })),
    );
    expect(await listDesigns(TOKEN)).toEqual([]);
  });

  it('crear un gist manda el spec con prefijo, privado y en design.json', async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: 'nuevo1' }));
    vi.stubGlobal('fetch', fetchMock);

    const design = spec();
    expect(await createDesign(TOKEN, design)).toBe('nuevo1');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/gists');
    const body = JSON.parse(String(init.body)) as {
      description: string;
      public: boolean;
      files: Record<string, { content: string }>;
    };
    expect(init.method).toBe('POST');
    expect(body.public).toBe(false);
    expect(body.description).toBe(`[designed] ${design.meta.name}`);
    expect(JSON.parse(body.files['design.json']!.content).meta.name).toBe(design.meta.name);
  });

  it('actualizar y eliminar devuelven true según la respuesta', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await updateDesign(TOKEN, 'abc123', spec())).toBe(true);
    expect(await deleteDesign(TOKEN, 'abc123')).toBe(true);

    const [, putInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const [, delInit] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(putInit.method).toBe('PATCH');
    expect(delInit.method).toBe('DELETE');
  });

  it('getDesign valida el spec del gist (contenido externo)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ files: { 'design.json': { content: '{"version":99,"meta":{}}' } } }),
      ),
    );
    expect(await getDesign(TOKEN, 'abc123')).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          files: { 'design.json': { content: JSON.stringify(exampleDesignSpec) } },
        }),
      ),
    );
    const design = await getDesign(TOKEN, 'abc123');
    expect(design?.meta.name).toBe(exampleDesignSpec.meta.name);
  });
});
