import { parseDesignSpec } from '@designed/schema';

import { clientIp, rateLimitShared } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Instala una plantilla compartida ("marketplace" sin backend): descarga el
 * JSON de un diseño desde un enlace raw de GitHub y lo valida con el schema
 * antes de devolverlo al builder.
 *
 * Defensas:
 * - Rate limit por IP (10 → 10/min).
 * - **Lista blanca de hosts** (solo `*.githubusercontent.com` en raw): el
 *   servidor nunca fetchea destinos arbitrarios → sin SSRF hacia redes
 *   internas. `redirect: 'error'` impide saltar la lista con una redirección.
 * - Solo https, timeout de 8 s y tope de 512 KB leídos **por streaming**
 *   (sin confiar en Content-Length).
 * - El resultado pasa por `parseDesignSpec`: un archivo que no es un diseño
 *   válido jamás llega al editor.
 */
const RATE = { windowMs: 60_000, max: 10 };
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 8_000;
const ALLOWED_HOSTS = new Set(['raw.githubusercontent.com', 'gist.githubusercontent.com']);

/** Lee la respuesta con tope de bytes; devuelve null si supera el límite. */
async function readCapped(response: Response): Promise<string | null> {
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (declared > MAX_BYTES) return null;

  const reader = response.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`install:${ip}`, RATE))) {
    return Response.json(
      { errors: ['Demasiadas instalaciones. Espera un minuto e inténtalo de nuevo.'] },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { errors: ['La petición debe ser JSON con un campo "url".'] },
      { status: 400 },
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(String(body.url ?? ''));
  } catch {
    return Response.json({ errors: ['La URL no es válida.'] }, { status: 400 });
  }
  if (parsed.protocol !== 'https:') {
    return Response.json({ errors: ['Solo se aceptan enlaces https.'] }, { status: 400 });
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    return Response.json(
      {
        errors: [
          'Solo se aceptan enlaces raw de GitHub (raw.githubusercontent.com o gist.githubusercontent.com).',
        ],
      },
      { status: 400 },
    );
  }

  let response: Response;
  try {
    response = await fetch(parsed, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
      headers: { accept: 'text/plain, application/json' },
    });
  } catch {
    return Response.json(
      { errors: ['No se pudo descargar el archivo (timeout o red).'] },
      { status: 502 },
    );
  }
  if (!response.ok) {
    return Response.json(
      { errors: [`El enlace respondió con ${response.status}.`] },
      { status: 502 },
    );
  }

  let text: string | null;
  try {
    text = await readCapped(response);
  } catch {
    return Response.json(
      { errors: ['No se pudo leer la respuesta (stream inválido).'] },
      { status: 502 },
    );
  }
  if (text === null) {
    return Response.json({ errors: ['El archivo supera los 512 KB.'] }, { status: 413 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return Response.json({ errors: ['El archivo no es JSON.'] }, { status: 422 });
  }

  const result = parseDesignSpec(raw);
  if (!result.success) {
    return Response.json({ errors: result.errors.slice(0, 6) }, { status: 422 });
  }
  return Response.json({ spec: result.data });
}
