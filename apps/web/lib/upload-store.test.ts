import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { storeImage } from './upload-store';

const putMock = vi.fn();

vi.mock('@vercel/blob', () => ({ put: (...args: unknown[]) => putMock(...args) }));

const BYTES = new Uint8Array([1, 2, 3, 4]);

describe('storeImage', () => {
  beforeEach(() => {
    putMock.mockReset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('con token sube a Vercel Blob y devuelve la URL pública', async () => {
    putMock.mockResolvedValue({
      url: 'https://mi-tienda.blob.vercel-storage.com/uploads/foto.png',
    });

    const url = await storeImage('foto.png', BYTES, {
      contentType: 'image/png',
      token: 'token-de-prueba',
    });

    expect(url).toBe('https://mi-tienda.blob.vercel-storage.com/uploads/foto.png');
    const [pathname, body, putOptions] = putMock.mock.calls[0] as [
      string,
      Buffer,
      Record<string, unknown>,
    ];
    expect(pathname).toBe('uploads/foto.png');
    expect(Array.from(body)).toEqual([1, 2, 3, 4]);
    expect(putOptions).toMatchObject({
      access: 'public',
      token: 'token-de-prueba',
      contentType: 'image/png',
    });
  });

  it('lee el token de BLOB_READ_WRITE_TOKEN (lo inyecta Vercel)', async () => {
    putMock.mockResolvedValue({ url: 'https://ejemplo.blob.vercel-storage.com/uploads/a.png' });
    process.env.BLOB_READ_WRITE_TOKEN = 'token-del-entorno';

    const url = await storeImage('a.png', BYTES, { contentType: 'image/jpeg' });

    expect(url).toContain('blob.vercel-storage.com');
    expect(putMock.mock.calls[0]?.[2]).toMatchObject({ token: 'token-del-entorno' });
  });

  it('sin token guarda en disco local y devuelve /uploads/…', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'dsg-uploads-'));
    try {
      const url = await storeImage('local.png', BYTES, {
        contentType: 'image/png',
        dir,
        token: null,
      });

      expect(url).toBe('/uploads/local.png');
      expect(putMock).not.toHaveBeenCalled();
      const stored = await readFile(path.join(dir, 'local.png'));
      expect(Array.from(stored)).toEqual([1, 2, 3, 4]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
