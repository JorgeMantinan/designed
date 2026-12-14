import type { DesignSpec } from '@designed/schema';

import { copyComponentSources } from './copy';
import { staticFiles } from './static-files';
import { workspaceFiles } from './workspace-files';
import type { ExportedFile, ExportedProject } from './index';

/**
 * DesignSpec → complete standalone workspace: Vite + React + TypeScript
 * frontend plus a layered Express backend and the AI brief (PROMPT.md).
 *
 * The result is a list of files ready to be zipped: the real component
 * sources (import-rewritten), baked tokens, structural types, the design
 * data and the server scaffold. `pnpm install && pnpm dev:all` works with
 * no workspace present.
 */
export async function generateProject(
  spec: DesignSpec,
  options: { static?: boolean } = {},
): Promise<ExportedProject> {
  const files: ExportedFile[] = [
    ...staticFiles(spec, options),
    // El scaffold del backend (server/, PROMPT.md, .env…) solo en el workspace.
    ...(options.static ? [] : workspaceFiles(spec)),
    ...(await copyComponentSources()),
  ];

  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file.path)) throw new Error(`Ruta duplicada al generar: ${file.path}`);
    seen.add(file.path);
  }

  return files.sort((left, right) => left.path.localeCompare(right.path));
}
