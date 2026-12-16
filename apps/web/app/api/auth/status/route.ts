import { cookies } from 'next/headers';

import { sessionFromCookie } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Estado de la sesión de GitHub: quién está conectado y si el OAuth está
 * configurado (para que el botón del builder muestre la guía en vez de
 * un error).
 */
export async function GET(): Promise<Response> {
  const store = await cookies();
  const session = await sessionFromCookie(store.get('dsg_session')?.value);

  return Response.json({
    user: session ? { login: session.login, name: session.name, avatar: session.avatar } : null,
    configured: Boolean(
      process.env.GITHUB_CLIENT_ID &&
      process.env.GITHUB_CLIENT_SECRET &&
      process.env.SESSION_SECRET,
    ),
  });
}
