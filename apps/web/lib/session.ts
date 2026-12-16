import { createHash } from 'node:crypto';

import { compactDecrypt, EncryptJWT } from 'jose';

/**
 * Sesión del builder cifrada en una cookie httpOnly (JWE dir/A256GCM).
 *
 * Por qué JWE y no un JWT firmado: dentro va el **access token de GitHub**,
 * así que el payload no debe ser legible si alguien roba la cookie. Sin
 * base de datos no hay dónde guardar el token en servidor, así que la
 * cookie cifrada es el almacén — solo el servidor con `SESSION_SECRET`
 * puede abrirla.
 */

export interface Session {
  /** GitHub login (identificador del usuario). */
  login: string;
  /** Nombre visible. */
  name: string;
  /** URL del avatar. */
  avatar: string;
  /** Access token de GitHub (scope `gist`). */
  token: string;
}

export const SESSION_COOKIE = 'dsg_session';
/** Duración de la sesión (días). */
export const SESSION_DAYS = 30;

/** Clave AES-256 derivada del secreto de sesión. */
function sessionKey(secret: string): Uint8Array {
  return new Uint8Array(createHash('sha256').update(secret).digest());
}

export async function encryptSession(session: Session, secret: string): Promise<string> {
  return await new EncryptJWT({
    login: session.login,
    name: session.name,
    avatar: session.avatar,
    token: session.token,
  })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .encrypt(sessionKey(secret));
}

/** Lee y descifra la sesión; devuelve null si falta, caducó o fue manipulada. */
export async function decryptSession(value: string, secret: string): Promise<Session | null> {
  try {
    const { plaintext } = await compactDecrypt(value, sessionKey(secret));
    const payload = JSON.parse(new TextDecoder().decode(plaintext)) as Partial<Session>;
    if (
      typeof payload.login !== 'string' ||
      typeof payload.token !== 'string' ||
      typeof payload.name !== 'string' ||
      typeof payload.avatar !== 'string'
    ) {
      return null;
    }
    return {
      login: payload.login,
      name: payload.name,
      avatar: payload.avatar,
      token: payload.token,
    };
  } catch {
    // Caducada, vacía o manipulada: se trata como no sesión.
    return null;
  }
}

/** Atajo para las rutas: lee la cookie de sesión con el secreto del entorno. */
export async function sessionFromCookie(value: string | undefined): Promise<Session | null> {
  const secret = process.env.SESSION_SECRET;
  if (!value || !secret) return null;
  return await decryptSession(value, secret);
}
