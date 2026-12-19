/**
 * Minimal in-memory sliding-window rate limiter.
 *
 * Single-instance by design (the MVP has no Redis): enough to blunt naive
 * abuse of expensive endpoints. Replace with a shared store when scaling out.
 */

export interface RateLimitOptions {
  /** Window length in milliseconds. */
  windowMs: number;
  /** Maximum hits per window per key. */
  max: number;
}

const hits = new Map<string, number[]>();

/**
 * Extracts the client IP, trusting only the reverse proxy in front.
 *
 * 1. `x-real-ip` lo fija el proxy inverso de confianza (Vercel lo escribe
 *    con el IP real): cabecera de un solo salto, sin cadena que manipular.
 * 2. Si no existe, la ÚLTIMA IP de `X-Forwarded-For` — el hop que añadió
 *    nuestro proxy más cercano. La primera la controla el cliente (un
 *    atacante podría prependarla para esquivar el rate limit por IP o
 *    agotar la cuota de otro usuario).
 */
export function clientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((hop) => hop.trim())
      .filter(Boolean);
    const last = hops[hops.length - 1];
    if (last) return last;
  }
  return 'local';
}

/**
 * Returns true when the key is still allowed, registering this hit.
 * Expired timestamps are pruned lazily and the map is swept to stay bounded.
 */
export function rateLimit(key: string, options: RateLimitOptions, now = Date.now()): boolean {
  const windowStart = now - options.windowMs;
  const timestamps = (hits.get(key) ?? []).filter((stamp) => stamp > windowStart);

  if (timestamps.length >= options.max) {
    hits.set(key, timestamps);
    return false;
  }

  timestamps.push(now);
  hits.set(key, timestamps);

  // Bounded sweep: forget keys without recent activity.
  if (hits.size > 5_000) {
    for (const [mapKey, values] of hits) {
      if (values.every((stamp) => stamp <= windowStart)) hits.delete(mapKey);
    }
  }

  return true;
}

/** Test hook: clears all counters. */
export function resetRateLimits(): void {
  hits.clear();
}

/**
 * Rate limit compartido para despliegues con varias réplicas.
 *
 * - Sin Redis configurado → contador local (el MVP, un solo proceso).
 * - Con Upstash Redis (o Vercel KV: protocolo REST compatible) → `INCR` +
 *   `EXPIRE` por ventana en el almacén compartido: todas las instancias ven
 *   el mismo contador y una ráfaga no se multiplica por réplica.
 * - Si Redis falla o tarda más de 1,5 s → se cae al contador local:
 *   disponibilidad primero (nunca se bloquea el servicio por un Redis caído).
 */
export async function rateLimitShared(
  key: string,
  options: RateLimitOptions,
  now = Date.now(),
): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_TOKEN;
  if (!url || !token) return rateLimit(key, options, now);

  const seconds = Math.max(1, Math.ceil(options.windowMs / 1_000));
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, seconds],
      ]),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`redis HTTP ${response.status}`);
    const data = (await response.json()) as Array<{ result?: unknown }>;
    const count = Number(data[0]?.result);
    if (!Number.isFinite(count)) throw new Error('redis: resultado no numérico');
    return count <= options.max;
  } catch {
    return rateLimit(key, options, now);
  }
}
