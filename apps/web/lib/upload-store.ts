import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { put } from '@vercel/blob';

/**
 * Almacenamiento de imágenes subidas por el builder.
 *
 * - **Con token de Vercel Blob** (Vercel lo inyecta solo como
 *   `BLOB_READ_WRITE_TOKEN`): la imagen se sube a Blob y la URL pública
 *   es estable — sobrevive a despliegues (el disco de las funciones es
 *   efímero y solo lectura fuera de /tmp). Gratis en Hobby: 1 GB,2.000
 *   subidas y 10 GB de transferencia al mes; si te pasas, Blob se pausa
 *   hasta el reinicio de la ventana **sin generar cargos**.
 * - **Sin token** (local): disco en `public/uploads/` como hasta ahora.
 */
export interface StoreImageOptions {
  /** MIME declarado (Blob lo sirve con su Content-Type correcto). */
  contentType: string;
  /** Token Blob; por defecto, `BLOB_READ_WRITE_TOKEN` del entorno. */
  token?: string | null;
  /** Carpeta destino del modo local (para tests: un tmpdir). */
  dir?: string;
}

/** Guarda la imagen y devuelve su URL pública (`/uploads/…` o Blob). */
export async function storeImage(
  name: string,
  bytes: Uint8Array,
  options: StoreImageOptions,
): Promise<string> {
  const token = options.token ?? process.env.BLOB_READ_WRITE_TOKEN;

  if (token) {
    const blob = await put(`uploads/${name}`, Buffer.from(bytes), {
      access: 'public',
      token,
      contentType: options.contentType,
    });
    return blob.url;
  }

  const dir = options.dir ?? path.join(process.cwd(), 'public', 'uploads');
  await mkdir(dir, { recursive: true });
  // Solo rama local (sin token): sin este ignore, Turbopack "traza el
  // proyecto entero" por la ruta dinámica (mismo fix que copy.ts, §43).
  await writeFile(path.join(/*turbopackIgnore: true*/ dir, name), bytes);
  return `/uploads/${name}`;
}
