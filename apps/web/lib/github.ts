import { parseDesignSpec } from '@designed/schema';
import type { DesignSpec } from '@designed/schema';

/**
 * Diseños en la nube **vía Gists de GitHub** (sin base de datos propia):
 * cada diseño es un gist privado con un único fichero `design.json` y una
 * description con el prefijo `[designed]` (así el listado filtra sin
 * mezclarse con otros gists del usuario).
 *
 * Todo habla con la API de GitHub mediante el access token de la sesión
 * (scope mínimo `gist`). Los `fetch` son directos: en los tests se
 * mockean con `vi.stubGlobal`.
 */

const API = 'https://api.github.com';
const GIST_FILE = 'design.json';
const PREFIX = '[designed]';

export interface DesignSummary {
  id: string;
  name: string;
  updatedAt: string;
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

/** Intercambia el `code` del callback OAuth por el access token. */
export async function exchangeCode(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string,
): Promise<string | null> {
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
    const data = (await response.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch {
    return null;
  }
}

/** Datos públicos del usuario autenticado (login, nombre, avatar). */
export async function fetchViewer(
  token: string,
): Promise<{ login: string; name: string; avatar: string } | null> {
  try {
    const response = await fetch(`${API}/user`, { headers: authHeaders(token) });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
    };
    return { login: data.login, name: data.name ?? data.login, avatar: data.avatar_url };
  } catch {
    return null;
  }
}

/**
 * Diseños del usuario: gists con `design.json` y description `[designed]…`.
 * Los gists ajenos o corruptos se ignoran en vez de romper la lista.
 */
export async function listDesigns(token: string): Promise<DesignSummary[]> {
  try {
    const response = await fetch(`${API}/gists?per_page=100`, { headers: authHeaders(token) });
    if (!response.ok) return [];
    const gists = (await response.json()) as {
      id: string;
      description: string | null;
      updated_at: string;
      files: Record<string, unknown>;
    }[];
    return gists
      .filter(
        (gist) => gist.description?.startsWith(PREFIX) === true && GIST_FILE in (gist.files ?? {}),
      )
      .map((gist) => ({
        id: gist.id,
        name: gist.description!.slice(PREFIX.length).trim() || 'Sin nombre',
        updatedAt: gist.updated_at,
      }));
  } catch {
    return [];
  }
}

/** Spec de un gist (validado con el schema: el contenido es externo). */
export async function getDesign(token: string, id: string): Promise<DesignSpec | null> {
  try {
    const response = await fetch(`${API}/gists/${id}`, { headers: authHeaders(token) });
    if (!response.ok) return null;
    const gist = (await response.json()) as {
      files?: Record<string, { content?: string }>;
    };
    const content = gist.files?.[GIST_FILE]?.content;
    if (!content) return null;
    const parsed = parseDesignSpec(JSON.parse(content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Crea el gist privado del diseño y devuelve su id. */
export async function createDesign(token: string, spec: DesignSpec): Promise<string | null> {
  try {
    const response = await fetch(`${API}/gists`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({
        description: `${PREFIX} ${spec.meta.name}`,
        public: false,
        files: { [GIST_FILE]: { content: JSON.stringify(spec, null, 2) } },
      }),
    });
    if (!response.ok) return null;
    const gist = (await response.json()) as { id: string };
    return gist.id;
  } catch {
    return null;
  }
}

/** Actualiza el diseño existente (mismo gist). */
export async function updateDesign(token: string, id: string, spec: DesignSpec): Promise<boolean> {
  try {
    const response = await fetch(`${API}/gists/${id}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({
        description: `${PREFIX} ${spec.meta.name}`,
        files: { [GIST_FILE]: { content: JSON.stringify(spec, null, 2) } },
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Elimina el gist del diseño. */
export async function deleteDesign(token: string, id: string): Promise<boolean> {
  try {
    const response = await fetch(`${API}/gists/${id}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return response.ok;
  } catch {
    return false;
  }
}
