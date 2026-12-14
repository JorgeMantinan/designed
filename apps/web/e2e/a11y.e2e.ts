import AxeBuilder from '@axe-core/playwright';
import type { Result } from 'axe-core';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Auditoría de accesibilidad automática (axe-core) sobre las vistas públicas
 * del builder: landing y editor con una plantilla cargada. Solo se falla con
 * violaciones CRÍTICAS/SERIAS de WCAG2.x A/AA (los avisos menores quedan
 * fuera para no ruido, pero se pueden revisar ampliando el filtro).
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

function seriousOnly(violations: Result[]): Result[] {
  return violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
}

function report(violations: Result[]): string {
  return JSON.stringify(
    violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target),
    })),
    null,
    2,
  );
}

async function analyze(page: Page): Promise<Result[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return seriousOnly(violations);
}

test('landing sin violaciones críticas/serias (axe · WCAG2.x AA)', async ({ page }) => {
  await page.goto('/');

  const violations = await analyze(page);
  expect(violations, report(violations)).toEqual([]);
});

test('builder sin violaciones críticas/serias (axe · WCAG2.x AA)', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  // Esperar a que la plantilla pinte su contenido y paleta en la preview
  // (escanear antes produce falsos positivos de contraste transitorios).
  await expect(
    page.frameLocator('#dsg-preview-frame').getByRole('heading', { name: /Tu idea merece/ }),
  ).toBeVisible();
  await page.waitForTimeout(300);

  const violations = await analyze(page);
  expect(violations, report(violations)).toEqual([]);
});
