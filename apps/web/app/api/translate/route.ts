import { clientIp, rateLimitShared } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Traducción con IA del panel "Traducir".
 *
 * Diseño de seguridad:
 * - La clave vive SOLO en el servidor (`TRANSLATE_API_KEY`); nunca viaja al
 *   cliente ni se registra en logs.
 * - La URL del proveedor es fija (o la fija el operador con
 *   `TRANSLATE_API_URL`): el cliente no controla ningún destino → sin SSRF.
 * - Rate limit por IP, cuerpo acotado y número de textos/tamaño limitados
 *   (el endpoint consume cuota de un servicio de pago: hay que acotarlo).
 *
 * Sin configurar responde503 con instrucciones claras (el botón del panel lo
 * muestra tal cual).
 */
const RATE = { windowMs: 60_000, max: 5 };
const MAX_BODY_BYTES = 64 * 1024;
const MAX_TEXTS = 200;
const MAX_TOTAL_CHARS = 4000;

interface TranslateBody {
  source: string;
  target: string;
  texts: Array<{ key: string; text: string }>;
}

/** Validación manual (sin dependencias): forma del cuerpo, sin tipar a ciegas. */
function parseBody(raw: string): { ok: true; value: TranslateBody } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'El cuerpo no es JSON válido.' };
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'El cuerpo debe ser un objeto.' };
  }
  const body = parsed as Partial<TranslateBody>;
  if (typeof body.source !== 'string' || body.source.length > 20) {
    return { ok: false, error: 'Falta "source" (idioma de origen).' };
  }
  if (typeof body.target !== 'string' || body.target.length > 20) {
    return { ok: false, error: 'Falta "target" (idioma de destino).' };
  }
  if (!Array.isArray(body.texts) || body.texts.length === 0) {
    return { ok: false, error: 'Falta "texts" (lista de textos a traducir).' };
  }
  if (body.texts.length > MAX_TEXTS) {
    return { ok: false, error: `Demasiados textos (máximo ${MAX_TEXTS} por petición).` };
  }

  let total = 0;
  for (const item of body.texts) {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof item.key !== 'string' ||
      item.key.length > 120 ||
      typeof item.text !== 'string' ||
      item.text.length > 2000
    ) {
      return { ok: false, error: 'Cada texto necesita "key" (string) y "text" (string).' };
    }
    total += item.text.length;
  }
  if (total > MAX_TOTAL_CHARS) {
    return { ok: false, error: `Textos demasiado largos (máximo ${MAX_TOTAL_CHARS} caracteres).` };
  }

  return { ok: true, value: { source: body.source, target: body.target, texts: body.texts } };
}

/** Extrae el objeto JSON de la respuesta (tolera ```json …``` alrededor). */
function extractJson(content: string): Record<string, string> | null {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as Record<string, string>;
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`translate:${ip}`, RATE))) {
    return Response.json(
      { errors: ['Demasiadas traducciones. Espera un minuto e inténtalo de nuevo.'] },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > MAX_BODY_BYTES) {
    return Response.json({ errors: ['Petición demasiado grande.'] }, { status: 413 });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return Response.json({ errors: ['No se pudo leer el cuerpo.'] }, { status: 400 });
  }
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ errors: ['Petición demasiado grande.'] }, { status: 413 });
  }

  const body = parseBody(raw);
  if (!body.ok) return Response.json({ errors: [body.error] }, { status: 400 });

  const apiKey = process.env.TRANSLATE_API_KEY ?? '';
  if (!apiKey) {
    // `errors` es lo que ve el usuario (siempre amable); `hint` es el
    // detalle técnico para el operador, que además queda en el log.
    const hint =
      'añade TRANSLATE_API_KEY al entorno del servidor (opcional: TRANSLATE_API_URL y TRANSLATE_MODEL)';
    console.warn('[translate] IA no configurada:', hint);
    return Response.json(
      {
        errors: [
          'La traducción con IA no está disponible en este momento. Puedes traducir los campos manualmente.',
        ],
        hint,
      },
      { status: 503 },
    );
  }

  const url = process.env.TRANSLATE_API_URL ?? 'https://api.openai.com/v1/chat/completions';
  const model = process.env.TRANSLATE_API_MODEL ?? 'gpt-4o-mini';
  const prompt = [
    `Traduce los textos del "${body.value.source}" al "${body.value.target}".`,
    'Respeta marcas, saltos de línea y mayúsculas. Devuelve SOLO un objeto JSON',
    'con la MISMA clave de cada texto y su traducción, sin comentarios.',
    '',
    JSON.stringify(Object.fromEntries(body.value.texts.map((item) => [item.key, item.text]))),
  ].join('\n');

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Eres un traductor profesional. Respondes únicamente con JSON.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    // Sin stack traces ni detalles de red para el cliente.
    return Response.json(
      { errors: ['El servicio de traducción no respondió. Inténtalo en unos segundos.'] },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    console.error('[translate] proveedor respondió', upstream.status);
    return Response.json(
      { errors: ['El servicio de traducción respondió con un error.'] },
      { status: 502 },
    );
  }

  const data = (await upstream.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const translations = extractJson(data?.choices?.[0]?.message?.content ?? '');
  if (!translations) {
    return Response.json(
      { errors: ['El servicio de traducción devolvió una respuesta inesperada.'] },
      { status: 502 },
    );
  }

  // Solo se devuelven las claves pedidas y con valor string.
  const result: Record<string, string> = {};
  for (const item of body.value.texts) {
    const value = translations[item.key];
    if (typeof value === 'string' && value.length > 0) result[item.key] = value;
  }
  if (Object.keys(result).length === 0) {
    return Response.json(
      { errors: ['No se pudo traducir ningún texto. Revisa la configuración.'] },
      { status: 502 },
    );
  }

  return Response.json({ translations: result });
}
