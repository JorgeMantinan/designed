import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { angularFiles, astroFiles, generateProject, plainFiles, slugify } from '@designed/codegen';
import type { ExportedFile } from '@designed/codegen';
import { parseDesignSpec } from '@designed/schema';
import type { DesignSpec } from '@designed/schema';
import { ZipArchive } from 'archiver';
import { PassThrough, Readable } from 'node:stream';

import { clientIp, rateLimitShared } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Hard cap for the incoming spec (the largest valid spec is far below this). */
const MAX_BODY_BYTES = 2 * 1024 * 1024;
/** Expensive endpoint:10 exports/minute/IP. */
const RATE = { windowMs: 60_000, max: 10 };

/**
 * Reads the request body as UTF-8, aborting as soon as it exceeds `max`
 * bytes (returns null). Bodies without Content-Length (chunked) would
 * otherwise be fully buffered in memory before any size check.
 */
async function readBodyCapped(request: Request, max: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';

  const decoder = new TextDecoder();
  let text = '';
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

/**
 * POST the design spec, receive a ZIP with the standalone Vite project.
 * Defenses: payload size cap (header + body), per-IP rate limit, Zod
 * validation with schema-bounded sizes, and sanitized error responses.
 * The archive streams to the response while the browser downloads it.
 */
/**
 * Assets `/uploads/…` referenciados en el diseño (subidos en el builder):
 * viajan también dentro del ZIP para que el export sea autónomo.
 * Rutas blindadas: solo `[A-Za-z0-9._-]` tras `/uploads/` y tope de
 *50 ficheros /20 MB (además del propio límite de2 MB del cuerpo).
 * En modo plano van a la raíz (`uploads/…`, junto a `index.html`); en el
 * proyecto Vite van bajo `public/` (única carpeta que Vite copia).
 */
async function collectUploads(
  spec: DesignSpec,
  options: { plain?: boolean } = {},
): Promise<ExportedFile[]> {
  const refs = new Set<string>();
  const scan = (value: unknown): void => {
    if (typeof value === 'string') {
      if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(value) && !value.includes('..')) refs.add(value);
      return;
    }
    if (Array.isArray(value)) value.forEach(scan);
    else if (value && typeof value === 'object') Object.values(value).forEach(scan);
  };
  scan(spec);

  const files: ExportedFile[] = [];
  let total = 0;
  for (const ref of [...refs].slice(0, 50)) {
    try {
      const buffer = await readFile(path.join(process.cwd(), 'public', ref));
      total += buffer.byteLength;
      if (total > 20 * 1024 * 1024) break;
      files.push({ path: options.plain ? ref.slice(1) : `public${ref}`, content: buffer });
    } catch {
      // Fichero borrado o ruta manipulada: se omite en lugar de fallar.
    }
  }
  return files;
}

export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`export:${ip}`, RATE))) {
    return Response.json(
      { errors: ['Demasiadas exportaciones. Espera un minuto e inténtalo de nuevo.'] },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  // ?static=1 → solo frontend (sin server/, PROMPT.md ni workspaces).
  // ?plain=1 → HTML plano (páginas + styles.css, sin build ni JavaScript).
  // ?astro=1 → proyecto Astro estático (build.format: 'file').
  // ?angular=1 → proyecto Angular standalone (router + innerHTML seguro).
  const searchParams = new URL(request.url).searchParams;
  const wantStatic = searchParams.get('static') === '1';
  const wantPlain = searchParams.get('plain') === '1';
  const wantAstro = searchParams.get('astro') === '1';
  const wantAngular = searchParams.get('angular') === '1';

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > MAX_BODY_BYTES) {
    return Response.json({ errors: ['El diseño es demasiado grande.'] }, { status: 413 });
  }

  let raw: string | null;
  try {
    // Lectura acotada: sin ella, un body chunked (sin Content-Length) podría
    // agotar la memoria antes de que corra la comprobación de tamaño.
    raw = await readBodyCapped(request, MAX_BODY_BYTES);
  } catch {
    return Response.json({ errors: ['No se pudo leer el cuerpo.'] }, { status: 400 });
  }
  if (raw === null) {
    return Response.json({ errors: ['El diseño es demasiado grande.'] }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ errors: ['El cuerpo no es JSON válido.'] }, { status: 400 });
  }

  const parsed = parseDesignSpec(payload);
  if (!parsed.success) {
    return Response.json({ errors: parsed.errors }, { status: 422 });
  }

  let files;
  try {
    files = wantAngular
      ? angularFiles(parsed.data)
      : wantAstro
        ? astroFiles(parsed.data)
        : wantPlain
          ? plainFiles(parsed.data)
          : await generateProject(parsed.data, { static: wantStatic });
    files.push(...(await collectUploads(parsed.data, { plain: wantPlain })));
  } catch (error) {
    // Log the detail server-side only: never leak internal paths to clients.
    console.error('[export] generación fallida:', error);
    return Response.json(
      { errors: ['No se pudo generar el proyecto. Inténtalo de nuevo.'] },
      { status: 500 },
    );
  }

  const passthrough = new PassThrough();
  const archive = new ZipArchive({ zlib: { level: 9 } });
  archive.on('warning', (error) => console.warn('[export]', error.message));
  archive.on('error', (error) => {
    passthrough.destroy(error);
  });

  archive.pipe(passthrough);
  for (const file of files) {
    archive.append(file.content, { name: file.path });
  }
  // Do NOT await: the browser consumes the stream (avoids backpressure stalls).
  void archive.finalize();

  const slug = slugify(parsed.data.meta.name);
  return new Response(Readable.toWeb(passthrough) as unknown as ReadableStream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${slug}.zip"`,
      'Cache-Control': 'no-store',
    },
  });
}
