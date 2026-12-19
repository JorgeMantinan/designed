import { cookies } from 'next/headers';

import { parseDesignSpec } from '@designed/schema';

import { deleteDesign, getDesign, updateDesign } from '../../../../lib/github';
import { clientIp, rateLimitShared } from '../../../../lib/rate-limit';
import { sessionFromCookie } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RATE = { windowMs: 60_000, max: 100 };

/** Los gists de GitHub son hex: bloquea cualquier otra cosa en la URL. */
const GIST_ID = /^[a-f0-9]{10,64}$/;

async function session(): Promise<Awaited<ReturnType<typeof sessionFromCookie>>> {
  const store = await cookies();
  return await sessionFromCookie(store.get('dsg_session')?.value);
}

async function check(request: Request, id: string): Promise<Response | null> {
  if (!(await rateLimitShared(`designs:${clientIp(request)}`, RATE))) {
    return Response.json({ errors: ['Demasiadas peticiones.'] }, { status: 429 });
  }
  // La sesión ANTES que el id: sin cookie ni se llega a evaluar la URL.
  if (!(await session())) {
    return Response.json({ errors: ['Conecta tu cuenta de GitHub primero.'] }, { status: 401 });
  }
  if (!GIST_ID.test(id)) {
    return Response.json({ errors: ['Identificador de diseño no válido.'] }, { status: 400 });
  }
  return null;
}

/** GET → el spec del gist (validado por el schema antes de servirlo). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const error = await check(request, id);
  if (error) return error;

  const current = (await session())!;
  const spec = await getDesign(current.token, id);
  if (!spec) {
    return Response.json({ errors: ['Diseño no encontrado o corrupto.'] }, { status: 404 });
  }
  return Response.json({ spec });
}

/** PUT → actualiza el diseño con el spec enviado. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const error = await check(request, id);
  if (error) return error;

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

  const current = (await session())!;
  const ok = await updateDesign(current.token, id, parsed.data);
  if (!ok) {
    return Response.json({ errors: ['GitHub no permitió actualizar el gist.'] }, { status: 502 });
  }
  return Response.json({ ok: true });
}

/** DELETE → elimina el gist del diseño. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const error = await check(request, id);
  if (error) return error;

  const current = (await session())!;
  const ok = await deleteDesign(current.token, id);
  if (!ok) {
    return Response.json({ errors: ['GitHub no permitió eliminar el gist.'] }, { status: 502 });
  }
  return Response.json({ ok: true });
}
