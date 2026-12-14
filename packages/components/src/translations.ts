import type { DesignSpec } from '@designed/schema';

/**
 * Content i18n (multi-idioma) del DesignSpec.
 *
 * Modelo: la ESTRUCTURA es única para todos los idiomas (secciones, enlaces,
 * colores, imágenes…) y solo los CAMPOS DE TEXTO se guardan por idioma en
 * `spec.translations[lang][idDelNodo][ruta]`.
 *
 * - `applyTranslations(spec)` deriva la VISTA para `spec.meta.lang` (la usan
 *   el renderer y, en el builder, los formularios).
 * - `syncViewIntoSource(source, view, lang, baseLang)` vuelca una edición he
 *   sobre la vista: los textos van a la tabla de traducciones (o directamente
 *   al contenido base si editas en el idioma original) y todo lo demás —
 *   estructura, colores, enlaces, imágenes — se copia al origen.
 *
 * Rutas: los campos sin id propio (items de FAQ, enlaces del pie…) se
 * referencian con índices respecto al nodo con id más cercano, p. ej.
 * `{ faq: { "items.0.question": "Why?" } }`.
 */

type JsonObject = Record<string, unknown>;

/**
 * Campos con texto visible del usuario: son los traducibles. Cualquier otro
 * string (href, src, icon, variant…) es compartido entre idiomas.
 */
export const TRANSLATABLE_FIELDS: ReadonlySet<string> = new Set([
  'alt',
  'answer',
  'author',
  'brandText',
  'buttonText',
  'copyright',
  'currency',
  'description',
  'emailPlaceholder',
  'expiredText',
  'features',
  'label',
  'messagePlaceholder',
  'name',
  'namePlaceholder',
  'period',
  'planName',
  'price',
  'question',
  'quote',
  'role',
  'successMessage',
  'suffix',
  'text',
  'title',
  'value',
]);

/** Nodos raíz sin id propio que reciben clave propia en la tabla. */
const SPECIAL_OWNERS = new Set(['meta', 'header', 'footer']);

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Escribe `value` en `path` solo si el destino existe y es string. */
function setAtPath(root: unknown, path: string[], value: string): boolean {
  let node: unknown = root;
  for (let index = 0; index < path.length - 1; index += 1) {
    const key = path[index]!;
    if (Array.isArray(node)) node = node[Number(key)];
    else if (isObject(node)) node = node[key];
    else return false;
    if (node === undefined || node === null) return false;
  }
  const last = path[path.length - 1]!;
  if (Array.isArray(node)) {
    const position = Number(last);
    if (!Number.isInteger(position) || typeof node[position] !== 'string') return false;
    node[position] = value;
    return true;
  }
  if (isObject(node) && typeof node[last] === 'string') {
    node[last] = value;
    return true;
  }
  return false;
}

/** Recorre el árbol visitando cada nodo "dueño" (con id o especial). */
function walkOwners(
  node: unknown,
  visit: (ownerKey: string, owner: JsonObject) => void,
  special?: string,
  root = false,
): void {
  if (Array.isArray(node)) {
    for (const item of node) walkOwners(item, visit);
    return;
  }
  if (!isObject(node)) return;

  const ownerKey = typeof node.id === 'string' ? node.id : special;
  if (ownerKey) visit(ownerKey, node);

  for (const [key, value] of Object.entries(node)) {
    walkOwners(value, visit, root && SPECIAL_OWNERS.has(key) ? key : undefined);
  }
}

/**
 * Deriva la vista del diseño en `spec.meta.lang`. Devuelve el mismo objeto
 * cuando no hay traducciones para ese idioma (idioma base: coste cero).
 */
export function applyTranslations(spec: DesignSpec): DesignSpec {
  // `meta.lang` es opcional en el espejo de tipos del export.
  const lang = spec.meta.lang ?? 'es';
  const table = spec.translations?.[lang];
  const hasPatch = table !== undefined && Object.keys(table).length > 0;
  // Idioma base sin parches: la vista ES el origen (cero coste, sin clonar).
  if (lang === spec.meta.baseLang && !hasPatch) return spec;

  const clone = structuredClone(spec);
  if (table) {
    walkOwners(
      clone,
      (ownerKey, owner) => {
        const patch = table[ownerKey];
        if (patch) {
          for (const [path, value] of Object.entries(patch)) {
            setAtPath(owner, path.split('.'), value);
          }
        }
      },
      undefined,
      true,
    );
  }
  return clone;
}

function isIdBearingList(value: unknown[]): boolean {
  return value.length > 0 && value.every((item) => isObject(item) && typeof item.id === 'string');
}

/** One translatable text field of the design, with base and active texts. */
export interface TranslatableEntry {
  /** Node id that owns the text (or 'meta' | 'header' | 'footer'). */
  owner: string;
  /** Field path relative to the owner ('text', 'items.0.question'…). */
  path: string;
  /** Field key (last segment): 'text', 'label', 'question'… */
  field: string;
  /** Text in the base language (the original content). */
  base: string;
  /** Text in the current view language (=== base when still pending). */
  current: string;
}

/**
 * Lists every translatable text of the design: the translation panel uses it
 * to show which fields are pending (current === base) and which are done,
 * and to jump straight to the node that owns each one.
 */
export function collectTranslatable(source: DesignSpec): TranslatableEntry[] {
  const view = applyTranslations(source);
  const viewOwners = new Map<string, JsonObject>();
  walkOwners(
    view,
    (key, node) => {
      if (!viewOwners.has(key)) viewOwners.set(key, node);
    },
    undefined,
    true,
  );

  const entries: TranslatableEntry[] = [];
  walkOwners(
    source,
    (key, owner) => {
      collectStrings(owner, viewOwners.get(key) ?? owner, key, [], entries);
    },
    undefined,
    true,
  );
  return entries;
}

/**
 * Walks one owner's subtree collecting whitelisted text fields. Nodes with
 * their own `id` are skipped: `walkOwners` visits them separately, so every
 * entry is attributed to its closest owner exactly once.
 */
function collectStrings(
  src: unknown,
  vw: unknown,
  owner: string,
  rel: string[],
  out: TranslatableEntry[],
): void {
  if (Array.isArray(src) && Array.isArray(vw)) {
    src.forEach((item, index) => {
      if (isObject(item) && typeof item.id === 'string') return; // dueño propio
      collectStrings(item, vw[index], owner, [...rel, String(index)], out);
    });
    return;
  }
  if (!isObject(src) || !isObject(vw)) return;

  for (const [key, value] of Object.entries(src)) {
    if (key === 'id') continue;
    if (isObject(value) && typeof value.id === 'string') continue; // walkOwners lo cubre
    const path = [...rel, key];

    if (typeof value === 'string' && TRANSLATABLE_FIELDS.has(key)) {
      const current = typeof vw[key] === 'string' ? (vw[key] as string) : value;
      out.push({ owner, path: path.join('.'), field: key, base: value, current });
      continue;
    }
    if (Array.isArray(value) && TRANSLATABLE_FIELDS.has(key)) {
      const viewList = Array.isArray(vw[key]) ? (vw[key] as unknown[]) : [];
      value.forEach((item, index) => {
        if (typeof item !== 'string') return;
        const current = typeof viewList[index] === 'string' ? (viewList[index] as string) : item;
        out.push({
          owner,
          path: [...path, String(index)].join('.'),
          field: key,
          base: item,
          current,
        });
      });
      continue;
    }
    if (isObject(value) || Array.isArray(value)) {
      collectStrings(value, vw[key], owner, path, out);
    }
  }
}

/**
 * Writes a translated text at `owner` + `path` (used to apply machine
 * translations to the view; the reducer's sync stores it as a translation).
 */
export function setNodeText(spec: DesignSpec, owner: string, path: string, value: string): boolean {
  let applied = false;
  walkOwners(
    spec,
    (key, node) => {
      if (!applied && key === owner) applied = setAtPath(node, path.split('.'), value);
    },
    undefined,
    true,
  );
  return applied;
}

/**
 * Sincroniza la vista (lo que el usuario ve y edita) sobre el origen:
 * textos → tabla de traducciones (o al origen si es el idioma base);
 * todo lo demás → origen (compartido). Muta `source`.
 */
export function syncViewIntoSource(
  source: DesignSpec,
  view: DesignSpec,
  lang: string,
  baseLang: string,
): void {
  const translate = lang !== baseLang && (lang === 'es' || lang === 'en');
  const patches: Record<string, Record<string, string>> = {};

  const syncPair = (
    src: unknown,
    vw: unknown,
    owner: string | null,
    rel: string[],
    root: boolean,
    set: (next: unknown) => void,
  ): void => {
    // Strings: traducibles → patch (idioma ajeno) o directo al origen.
    if (typeof src === 'string' && typeof vw === 'string') {
      if (src === vw) return;
      const field = rel[rel.length - 1] ?? '';
      if (translate && owner && TRANSLATABLE_FIELDS.has(field)) {
        (patches[owner] ??= {})[rel.join('.')] = vw;
      } else {
        set(vw);
      }
      return;
    }

    if (Array.isArray(src) && Array.isArray(vw)) {
      // Listas de nodos con id (secciones, páginas, menú…): se emparejan por
      // id para que reordenar no mezcle textos entre idiomas.
      if (isIdBearingList(src) && isIdBearingList(vw)) {
        const byId = new Map(src.map((item) => [(item as JsonObject).id as string, item]));
        const next = vw.map((item) => {
          const base = byId.get((item as JsonObject).id as string);
          if (!base) return structuredClone(item); // nodo nuevo (compartido)
          syncPair(base, item, null, [], false, () => undefined);
          return base;
        });
        set(next);
        return;
      }
      // Resto de listas: prefijo común por posición + alta/baja al final.
      const shared = Math.min(src.length, vw.length);
      for (let index = 0; index < shared; index += 1) {
        syncPair(src[index], vw[index], owner, [...rel, String(index)], false, (next) => {
          src[index] = next;
        });
      }
      if (vw.length > shared) {
        for (let index = shared; index < vw.length; index += 1) {
          src.push(structuredClone(vw[index]));
        }
      } else if (vw.length < shared) {
        src.length = vw.length;
      }
      return;
    }

    if (isObject(src) && isObject(vw)) {
      const selfId = typeof vw.id === 'string' ? vw.id : null;
      const hereOwner = selfId ?? owner;
      const baseRel = selfId ? [] : rel;

      for (const key of Object.keys(src)) {
        if (!(key in vw)) {
          delete src[key]; // eliminado en la vista: estructura compartida.
          continue;
        }
        // Los owners especiales (meta/header/footer) son el propio nodo: sus
        // rutas empiezan en sus campos, no en su nombre.
        const specialChild = root && SPECIAL_OWNERS.has(key);
        syncPair(
          src[key],
          vw[key],
          specialChild ? key : hereOwner,
          specialChild ? [] : [...baseRel, key],
          false,
          (next) => {
            src[key] = next;
          },
        );
      }
      for (const key of Object.keys(vw)) {
        if (!(key in src)) src[key] = structuredClone(vw[key]); // campo nuevo
      }
      return;
    }

    // Tipos incompatibles o escalares no traducibles: copia estructural.
    if (JSON.stringify(src) !== JSON.stringify(vw)) set(structuredClone(vw));
  };

  syncPair(source, view, null, [], true, () => undefined);

  if (translate) {
    (source.translations as Record<string, unknown>)[lang] = patches;
  }
}
