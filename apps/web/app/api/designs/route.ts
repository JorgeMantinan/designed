import { cookies } from 'next/headers';

import { parseDesignSpec } from '@designed/schema';

import { createDesign, listDesigns } from '../../../lib/github';
import { clientIp, rateLimitShared } from '../../../lib/rate-limit';
import { sessionFromCookie } from '../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**100 operaciones de diseños/minuto/IP (el límite real lo pone GitHub). */
const RATE = { windowMs: 60_000, max: 100 };

/** GET → lista de diseños del usuario (gists `[designed]`). */
export async function GET(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`designs:${ip}`, RATE))) {
    return Response.json({ errors: ['Demasiadas peticiones.'] }, { status: 429 });
  }

  const store = await cookies();
  const session = await sessionFromCookie(store.get('dsg_session')?.value);
  if (!session) {
    return Response.json({ errors: ['Conecta tu cuenta de GitHub primero.'] }, { status: 401 });
  }

  const designs = await listDesigns(session.token);
  return Response.json({ designs });
}

/** POST → crea un gist nuevo con el diseño y devuelve su id. */
export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  if (!(await rateLimitShared(`designs:${ip}`, RATE))) {
    return Response.json({ errors: ['Demasiadas peticiones.'] }, { status: 429 });
  }

  const store = await cookies();
  const session = await sessionFromCookie(store.get('dsg_session')?.value);
  if (!session) {
    return Response.json({ errors: ['Conecta tu cuenta de GitHub primero.'] }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ errors: ['El cuerpo no es JSON válido.'] }, { status: 400 });
  }
  const parsed = parseDesignSpec(payload);
  if (!parsed.success) {
    return Response.json({ errors: parsed.errors }, { status: 422 });
  }

  const id = await createDesign(session.token, parsed.data);
  if (!id) {
    return Response.json(
      { errors: ['GitHub no permitió crear el gist (rate limit de la API).'] },
      { status: 502 },
    );
  }
  return Response.json({ id }, { status: 201 });
}
