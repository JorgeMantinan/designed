import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { exchangeCode, fetchViewer } from '../../../../lib/github';
import { encryptSession, SESSION_COOKIE, SESSION_DAYS } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Callback del OAuth: verifica el `state` (anti-CSRF), cambia el `code`
 * por el access token, guarda la sesión CIFRADA en una cookie httpOnly y
 * vuelve al builder. Cualquier fallo redirige al builder con un aviso
 * (sin verter detalles del intercambio en la URL).
 */
export async function GET(request: Request): Promise<Response> {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(
    /\/$/,
    '',
  );
  const fail = (reason: string): Response =>
    NextResponse.redirect(`${origin}/builder?aviso=github-${reason}`);

  const params = new URL(request.url).searchParams;
  const code = params.get('code');
  const state = params.get('state');

  const store = await cookies();
  const expected = store.get('dsg_oauth_state')?.value;
  if (!code || !state || !expected || state !== expected) return fail('state');

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const secret = process.env.SESSION_SECRET;
  if (!clientId || !clientSecret || !secret) return fail('config');

  const token = await exchangeCode(code, clientId, clientSecret, `${origin}/api/auth/callback`);
  if (!token) return fail('token');

  const viewer = await fetchViewer(token);
  if (!viewer) return fail('usuario');

  const sessionValue = await encryptSession({ ...viewer, token }, secret);
  const response = NextResponse.redirect(`${origin}/builder`);
  response.cookies.set(SESSION_COOKIE, sessionValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
    path: '/',
  });
  response.cookies.delete('dsg_oauth_state');
  return response;
}
