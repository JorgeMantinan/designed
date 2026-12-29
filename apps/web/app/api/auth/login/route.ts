import { randomBytes } from 'node:crypto';

import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Inicia el OAuth de GitHub (scope `gist` mínimo para leer/escribir los
 * gists de diseños). El `state` aleatorio se guarda en una cookie
 * httpOnly y se verifica en el callback (protección anti-CSRF).
 */
export async function GET(request: Request): Promise<Response> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret || !process.env.SESSION_SECRET) {
    // `errors` es lo que ve el usuario (siempre amable); `hint` es el
    // detalle técnico para el operador, que además queda en el log.
    const hint =
      'añade GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET y SESSION_SECRET al .env (OAuth App con callback /api/auth/callback)';
    console.warn('[auth] GitHub OAuth no configurado:', hint);
    return Response.json(
      { errors: ['El inicio de sesión con GitHub no está disponible en este momento.'], hint },
      { status: 503 },
    );
  }

  const state = randomBytes(16).toString('hex');
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(
    /\/$/,
    '',
  );

  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', `${origin}/api/auth/callback`);
  // Scope mínimo: solo gists (los diseños). Sin acceso a repos ni emails.
  authorize.searchParams.set('scope', 'gist');
  authorize.searchParams.set('state', state);

  const response = NextResponse.redirect(authorize.toString());
  response.cookies.set('dsg_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 600,
    path: '/',
  });
  return response;
}
