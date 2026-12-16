import { describe, expect, it } from 'vitest';

import { decryptSession, encryptSession } from './session';

const SECRET = 'secreto-de-prueba-suficientemente-largo';
const SESSION = {
  login: 'ana-dev',
  name: 'Ana Pérez',
  avatar: 'https://avatars.example.com/ana.png',
  token: 'ghp_TOKENSECRETO123',
};

describe('sesión de GitHub (cookie JWE cifrada)', () => {
  it('cifra y descifra la sesión completa', async () => {
    const value = await encryptSession(SESSION, SECRET);
    expect(await decryptSession(value, SECRET)).toEqual(SESSION);
  });

  it('el token y el usuario NO aparecen en claro en la cookie', async () => {
    const value = await encryptSession(SESSION, SECRET);
    expect(value).not.toContain(SESSION.token);
    expect(value).not.toContain(SESSION.login);
    expect(value).not.toContain('Ana');
    // Formato JWE compacto:5 bloques separados por puntos.
    expect(value.split('.')).toHaveLength(5);
  });

  it('rechaza la cookie con otro secreto, basura o manipulada', async () => {
    const value = await encryptSession(SESSION, SECRET);
    expect(await decryptSession(value, 'otro-secreto-distinto')).toBeNull();
    expect(await decryptSession('basura', SECRET)).toBeNull();
    expect(await decryptSession('', SECRET)).toBeNull();

    // Alterar el último bloque (ciphertext/tag) rompe el descifrado.
    const tampered = `${value.slice(0, -4)}AAAA`;
    expect(await decryptSession(tampered, SECRET)).toBeNull();
  });

  it('rechaza payloads sin los campos obligatorios', async () => {
    // Un JWT legible firmado con otra clave: no es un JWE nuestro y, aun
    // si lo fuera, le faltan los campos obligatorios de la sesión.
    const { SignJWT } = await import('jose');
    const forged = await new SignJWT({ login: 'atacante' })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('30d')
      .sign(new TextEncoder().encode('otra-clave'));
    expect(await decryptSession(forged, SECRET)).toBeNull();
  });
});
