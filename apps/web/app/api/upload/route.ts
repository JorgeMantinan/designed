import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { clientIp, rateLimitShared } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Subida de imágenes locales para los campos de imagen del builder.
 *
 * Defensas:
 * - Rate limit por IP (5 →10/min) y tope de5 MB por archivo.
 * - Solo MIME de imagen en lista blanca, con **firma mágica** verificada:
 *   un .html renombrado a .png no pasa (y el servidor sirve con `nosniff`).
 * - SVG rechazado: se sirve desde nuestro origen y navegar a él ejecutaría
 *   scripts en el contexto del sitio.
 * - Nombre generado por el servidor (UUID + extensión del MIME): sin
 *   traversal de rutas ni colisiones.
 */
const RATE = { windowMs: 60_000, max: 10 };
const MAX_BYTES = 5 * 1024 * 1024;

const UPLOAD_TYPES: Record<string, { ext: string; magic: (bytes: Uint8Array) => boolean }> = {
  'image/png': {
    ext: 'png',
    magic: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/gif': { ext: 'gif', magic: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  'image/webp': {
    ext: 'webp',
    magic: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57,
  },
  'image/avif': { ext: 'avif', magic: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 },
};

export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`upload:${ip}`, RATE))) {
    return Response.json(
      { errors: ['Demasiadas subidas. Espera un minuto e inténtalo de nuevo.'] },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { errors: ['La petición debe ser multipart/form-data con un campo "file".'] },
      { status: 400 },
    );
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return Response.json({ errors: ['Falta el archivo (campo "file").'] }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ errors: ['Imagen demasiado grande (máximo5 MB).'] }, { status: 413 });
  }

  const type = UPLOAD_TYPES[file.type];
  if (!type) {
    return Response.json(
      { errors: ['Formato no admitido: usa PNG, JPEG, GIF, WEBP o AVIF (sin SVG).'] },
      { status: 415 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!type.magic(bytes)) {
    return Response.json(
      { errors: ['El contenido del archivo no coincide con el tipo de imagen declarado.'] },
      { status: 415 },
    );
  }

  const name = `${randomUUID()}.${type.ext}`;
  const dir = path.join(process.cwd(), 'public', 'uploads');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);

  return Response.json({ url: `/uploads/${name}` });
}
