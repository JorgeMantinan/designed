import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cierra la sesión (borra la cookie cifrada). */
export async function POST(): Promise<Response> {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete('dsg_session');
  return response;
}
