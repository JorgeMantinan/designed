import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from './proxy';

function cspOf(path = '/builder'): string {
  return (
    proxy(new NextRequest(`http://localhost${path}`)).headers.get('content-security-policy') ?? ''
  );
}

function scriptSrcOf(csp: string): string {
  return /script-src[^;]*/.exec(csp)?.[0] ?? '';
}

describe('proxy (CSP con nonce en /builder)', () => {
  it('emite una CSP estricta: nonce + strict-dynamic y sin atajos de script', () => {
    const csp = cspOf();

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain('strict-dynamic');
    expect(csp).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);

    // NODE_ENV de test = 'test' (no dev): producción sin unsafe-* en scripts.
    const scriptSrc = scriptSrcOf(csp);
    expect(scriptSrc).not.toContain('unsafe-inline');
    expect(scriptSrc).not.toContain('unsafe-eval');
  });

  it('el nonce cambia entre peticiones (nunca reutilizable)', () => {
    const nonceOf = (csp: string): string => /'nonce-([^']+)'/.exec(csp)?.[1] ?? '';

    const first = nonceOf(cspOf());
    const second = nonceOf(cspOf());
    expect(first).not.toBe('');
    expect(first).not.toBe(second);
  });

  it('mantén los estilos inline (los atributos style de React no admiten nonce)', () => {
    expect(cspOf()).toContain("style-src 'self' 'unsafe-inline'");
  });
});
