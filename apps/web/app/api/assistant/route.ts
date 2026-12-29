import { buildCatalogPrompt, parseAssistantReply } from '../../../lib/assistant';
import { clientIp, rateLimitShared } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Asistente con IA de la galería: el usuario describe la web que quiere
 * y la IA elige plantilla + paleta + estilo + iluminación del catálogo.
 *
 * Diseño de seguridad (espejo de /api/translate):
 * - La clave vive SOLO en el servidor (`ASSISTANT_API_KEY`, con reserva
 *   en `TRANSLATE_API_KEY` para no duplicar configuración); nunca viaja
 *   al cliente ni se registra en logs.
 * - La URL del proveedor es fija (o la fija el operador con
 *   `ASSISTANT_API_URL`): el cliente no controla ningún destino → sin SSRF.
 * - Rate limit por IP más cerrado que el de traducción (una llamada
 *   consume cuota de pago y el usuario solo necesita una por sesión).
 * - Cuerpo acotado, mensaje limitado y respuesta validada contra el
 *   catálogo: la IA NO puede inyectar ids que no existan.
 *
 * Sin configurar responde503 con instrucciones claras.
 */
const RATE = { windowMs: 60_000, max: 4 };
const MAX_BODY_BYTES = 8 * 1024;
const MAX_MESSAGE_CHARS = 600;

interface AssistantBody {
  message: string;
}

/** Validación manual (sin dependencias): forma del cuerpo, sin tipar a ciegas. */
function parseBody(raw: string): { ok: true; value: AssistantBody } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'El cuerpo no es JSON válido.' };
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'El cuerpo debe ser un objeto.' };
  }
  const body = parsed as Partial<AssistantBody>;
  if (typeof body.message !== 'string' || body.message.trim().length < 3) {
    return { ok: false, error: 'Falta "message" (describe la web que quieres).' };
  }
  if (body.message.length > MAX_MESSAGE_CHARS) {
    return { ok: false, error: `Descripción demasiado larga (máximo ${MAX_MESSAGE_CHARS}).` };
  }
  return { ok: true, value: { message: body.message.trim() } };
}

/**
 * POST /api/assistant — devuelve una receta (plantilla, paleta, estilo,
 * iluminación) elegida por IA para la web que describe el usuario.
 */
export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`assistant:${ip}`, RATE))) {
    return Response.json(
      { errors: ['Demasiadas consultas al asistente. Espera un minuto e inténtalo de nuevo.'] },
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

  const apiKey = process.env.ASSISTANT_API_KEY ?? process.env.TRANSLATE_API_KEY ?? '';
  if (!apiKey) {
    // `errors` es lo que ve el usuario (siempre amable); `hint` es el
    // detalle técnico para el operador, que además queda en el log.
    const hint =
      'añade ASSISTANT_API_KEY al entorno del servidor (opcional: ASSISTANT_API_URL y ASSISTANT_API_MODEL)';
    console.warn('[assistant] IA no configurada:', hint);
    return Response.json(
      {
        errors: [
          'El asistente con IA no está disponible en este momento. Mientras tanto, puedes elegir la plantilla, la paleta y el estilo a mano.',
        ],
        hint,
      },
      { status: 503 },
    );
  }

  const url = process.env.ASSISTANT_API_URL ?? 'https://api.openai.com/v1/chat/completions';
  const model = process.env.ASSISTANT_API_MODEL ?? 'gpt-4o-mini';
  const prompt = [
    'Eres el asistente del constructor de webs "designed". El usuario te cuenta qué web quiere',
    'y tú eliges la receta óptima del catálogo de abajo.',
    'Responde SOLO con un objeto JSON con estas claves:',
    '- "reply":1-2 frases en español explicando tu elección.',
    '- "templateId", "paletteId", "style", "lighting": ids EXACTOS del catálogo.',
    'Nunca inventes ids: si dudas de uno, usa null. Máximo un estilo por respuesta.',
    '',
    'CATÁLOGO:',
    buildCatalogPrompt(),
    '',
    `PETICIÓN DEL USUARIO: ${body.value.message}`,
  ].join('\n');

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Eres un director de arte que elige plantilla, paleta, estilo e iluminación. Respondes únicamente con JSON.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    // Sin stack traces ni detalles de red para el cliente.
    return Response.json(
      { errors: ['El servicio del asistente no respondió. Inténtalo en unos segundos.'] },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    console.error('[assistant] proveedor respondió', upstream.status);
    return Response.json(
      { errors: ['El servicio del asistente respondió con un error.'] },
      { status: 502 },
    );
  }

  const data = (await upstream.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const suggestion = parseAssistantReply(data?.choices?.[0]?.message?.content ?? '');
  if (!suggestion) {
    return Response.json(
      { errors: ['El servicio del asistente devolvió una respuesta inesperada.'] },
      { status: 502 },
    );
  }

  return Response.json(suggestion);
}
