import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** La preview vive en un iframe: los localizadores deben entrar en él. */
function preview(page: Page) {
  return page.frameLocator('#dsg-preview-frame');
}

/**
 * Fila del árbol por su texto: el contenedor ya no es role=button (los
 * botones mini son hermanos del label), así que se localiza por clase.
 */
function treeRow(page: Page, text: string | RegExp) {
  return page.locator('div[class*="treeItem"]', { hasText: text });
}

test('galería: plantillas filtrables y tira de paletas', async ({ page }) => {
  await page.goto('/builder');

  await expect(page.getByRole('heading', { name: 'Elige por dónde empezar' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Landing clásica/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Menú esquinado/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Diseño en blanco/ })).toBeVisible();

  // Filtrado por preferencia (AND): solo queda la plantilla con esa etiqueta.
  await page.getByRole('button', { name: 'menu-esquinado', exact: true }).click();
  await expect(page.getByRole('button', { name: /Landing clásica/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Menú esquinado/ })).toHaveCount(1);

  await page.getByRole('button', { name: 'limpiar ✕' }).click();
  await expect(page.getByRole('button', { name: /Landing clásica/ })).toBeVisible();

  // Catálogo ampliado: las nuevas plantillas aparecen en la galería.
  await expect(page.getByRole('button', { name: /Tienda online/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Negocio local/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Restaurante/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Curso online/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Agencia digital/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Evento/ })).toBeVisible();

  // Tira de paletas (catálogo amplio).
  expect(await page.getByRole('option').count()).toBeGreaterThan(40);

  // Categoría "Estilo": la web nace ya acabada con el preset elegido.
  await expect(page.getByRole('listbox', { name: 'Estilos' })).toBeVisible();
  await page.getByRole('option', { name: 'Pop art', exact: true }).click();
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-style', 'pop-art');
});

test('asistente IA: pide la receta y gestiona la respuesta', async ({ page }) => {
  await page.goto('/builder');

  const ask = page.getByLabel('Describe la web que quieres');
  await expect(ask).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buscar opciones' })).toBeDisabled();

  await ask.fill('Una web para mi cafetería de especialidad');
  await page.getByRole('button', { name: 'Buscar opciones' }).click();

  // Sin ASSISTANT_API_KEY el endpoint responde503 con un mensaje amable
  // (la galería lo pinta como alerta accesible); con clave, la receta.
  // Ojo: el route announcer de Next también es role=alert → acotamos al <p>.
  const alert = page.locator('p[role="alert"]');
  const recipe = page.getByText('Receta:');
  await expect(alert.or(recipe).first()).toBeVisible({ timeout: 30_000 });
  if (await alert.isVisible()) {
    await expect(alert).toContainText('no está disponible');
    // Nunca se filtran variables de entorno al usuario final.
    await expect(alert).not.toContainText('API_KEY');
  } else {
    await expect(page.getByRole('button', { name: 'Crear la web' })).toBeEnabled();
  }
});

test('esquinas/sombras del usuario ganan al estilo y los hovers de enlaces funcionan', async ({
  page,
}) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // ── Esquinas: el preset del estilo NO pisa el ajuste del usuario ──
  await page.getByRole('button', { name: /Diseño —/ }).click();
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('cyberpunk'); // radius0
  await page
    .locator('div[role="radiogroup"][aria-label="Redondeo"]')
    .getByRole('radio', { name: 'Redondeado', exact: true })
    .click();

  const card = preview(page).locator('[class*="card" i]').first();
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el).borderRadius).catch(() => ''), {
      timeout: 10_000,
    })
    .not.toBe('0px');

  // ── Sombras: ídem con brutalist (preset de sombra dura) ──
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('brutalist');
  await page
    .locator('div[role="radiogroup"][aria-label="Estilo de sombra"]')
    .getByRole('radio', { name: 'Equilibrada' })
    .click();

  // El preset redeclara --shadow-* en los hijos directos del raíz: ahí
  // debe ganar el valor del usuario (Equilibrada), no el de brutalist.
  const rootChild = preview(page).locator('.dsg-root > *').first();
  await expect
    .poll(
      () =>
        rootChild
          .evaluate((el) => getComputedStyle(el).getPropertyValue('--shadow-md'))
          .catch(() => ''),
      { timeout: 10_000 },
    )
    .toContain('0 8px 20px');

  // ── Hovers de enlaces (layout top):3 tipos con efecto visible ──
  await page.getByRole('button', { name: /Menú superior/ }).click();
  const burger = preview(page).locator('button[aria-controls="dsg-nav"]');
  if (await burger.isVisible()) await burger.click();
  const link = preview(page).locator('#dsg-nav a').first();
  await expect(link).toBeVisible();

  const expectHoverChange = async (
    target: typeof link,
    type: string,
    prop: 'transform' | 'boxShadow' | 'backgroundSize',
  ): Promise<void> => {
    await page.getByRole('combobox', { name: /Animación de los enlaces/ }).selectOption(type);
    await expect(target).toHaveAttribute('data-hover', type, { timeout: 10_000 });
    const before = await target.evaluate((el, p) => getComputedStyle(el)[p], prop);
    await target.hover({ timeout: 5_000 });
    await page.waitForTimeout(450);
    const after = await target.evaluate((el, p) => getComputedStyle(el)[p], prop);
    expect(after, `hover ${type}: ${before} → ${after}`).not.toBe(before);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(250);
  };

  await expectHoverChange(link, 'lift', 'transform');
  await expectHoverChange(link, 'glow', 'boxShadow');
  await expectHoverChange(link, 'underline', 'backgroundSize');

  // ── El mismo hover en el template con layout ANGLED ──
  await page.goto('/builder');
  await page.getByRole('button', { name: /Menú esquinado/ }).click();
  await page.getByRole('button', { name: /Menú superior/ }).click();
  // Esperar a que el preview renderice antes de tocar el burger.
  await expect(preview(page).locator('#dsg-nav')).toBeAttached({ timeout: 15_000 });
  const burger2 = preview(page).locator('button[aria-controls="dsg-nav"]');
  if (await burger2.isVisible()) await burger2.click();
  const link2 = preview(page).locator('#dsg-nav a').first();
  await expect(link2).toBeVisible();

  await expectHoverChange(link2, 'lift', 'transform');
  await expectHoverChange(link2, 'underline', 'backgroundSize');
});

test('flujo completo: template → editor → propiedades → deshacer', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // El editor se abre con las tres zonas.
  await expect(page.getByRole('button', { name: /Plantillas/ })).toBeVisible();
  await expect(page.getByText('☰ Menú superior')).toBeVisible();
  await expect(
    preview(page).getByRole('heading', { name: 'Tu idea merece una web increíble' }),
  ).toBeVisible();

  // Seleccionar una sección en el árbol → panel de propiedades contextual.
  await page.getByRole('button', { name: /^Sección 1/ }).click();
  await expect(page.getByText('Sección 1 · Hero')).toBeVisible();
  await expect(page.getByText('Tipo de fondo')).toBeVisible();

  // Renombrar el diseño (commit al desenfocar).
  const nameInput = page.getByPlaceholder('Nombre del diseño');
  await nameInput.fill('Mi web de prueba');
  await nameInput.blur();
  await expect(page.getByText('Diseño — Mi web de prueba')).toBeVisible();

  // Deshacer con el botón de la topbar.
  await page.getByTitle('Deshacer (Ctrl+Z)').click();
  await expect(page.getByText('Diseño — Landing clásica')).toBeVisible();

  // Petición: añadir columna visible desde la lista de filas.
  await page.locator('button[title="Añadir columna a esta fila"]').click();
  await expect(page.getByText('Fila 1 · 2 col.')).toBeVisible();

  // Petición: nueva sección desde presets con contenido y animaciones.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Cifras con spotlight/ }).click();
  await expect(page.getByText(/Sección \d+ · Cifras/)).toBeVisible();
  await expect(page.getByText('Tipo de fondo')).toBeVisible();
});

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('subir imagen: URL local en el campo y viaja dentro del ZIP', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Sección con imágenes (Galería) y clic en la primera imagen de la preview.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Galería de imágenes/ }).click();
  await preview(page).locator('img').first().click();

  // Subir desde el campo "URL de la imagen" (input oculto del botón).
  const campo = page.getByRole('textbox', { name: 'URL de la imagen' });
  await page
    .locator('input[type="file"][accept*="image"]')
    .setInputFiles({ name: 'prueba.png', mimeType: 'image/png', buffer: PNG_1X1 });
  await expect(campo).toHaveValue(/^\/uploads\/[0-9a-f-]+\.png$/);

  // El servidor sirve la imagen recién subida.
  const url = await campo.inputValue();
  const served = await page.request.get(url);
  expect(served.status()).toBe(200);

  // El ZIP exportado incluye el asset (la cabecera zip guarda el nombre).
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar ZIP/ }).click();
  const download = await downloadPromise;
  const buffer = await readFile((await download.path())!);
  expect(buffer.includes('uploads/')).toBe(true);

  // Limpieza del fichero subido.
  await rm(path.join(process.cwd(), 'public', url), { force: true });
});

test('exportar ZIP: descarga un archivo válido', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Menú esquinado/ }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar ZIP/ }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const filePath = await download.path();
  expect(filePath).toBeTruthy();

  const buffer = await readFile(filePath!);
  expect(buffer.subarray(0, 2).toString()).toBe('PK');
  expect(buffer.byteLength).toBeGreaterThan(10_000);

  // Variante estática: solo frontend, nombre de fichero distintivo.
  const staticPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /ZIP estático/ }).click();
  const staticDownload = await staticPromise;
  expect(staticDownload.suggestedFilename()).toMatch(/-estatico\.zip$/);

  const staticPath = await staticDownload.path();
  const staticBuffer = await readFile(staticPath!);
  expect(staticBuffer.subarray(0, 2).toString()).toBe('PK');
  expect(staticBuffer.byteLength).toBeGreaterThan(10_000);
});

test('HTML plano: descarga un ZIP con index.html y styles.css', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /HTML plano/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('-plano.zip');

  // Las cabeceras ZIP guardan cada entrada en claro: se pueden buscar los
  // nombres (el contenido va comprimido y se verifica en los tests de codegen).
  const buffer = await readFile((await download.path())!);
  expect(buffer.includes('index.html')).toBe(true);
  expect(buffer.includes('styles.css')).toBe(true);
  expect(buffer.includes('404.html')).toBe(true);
});

test('export Astro: descarga un proyecto con layout y páginas', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Astro/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('-astro.zip');

  // Las cabeceras ZIP guardan cada entrada en claro.
  const buffer = await readFile((await download.path())!);
  expect(buffer.includes('astro.config.mjs')).toBe(true);
  expect(buffer.includes('index.astro')).toBe(true);
  expect(buffer.includes('global.css')).toBe(true);
  expect(buffer.includes('BaseLayout')).toBe(true);
});

test('export Angular: descarga un proyecto standalone con router', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Angular/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('-angular.zip');

  // Las cabeceras ZIP guardan cada entrada en claro.
  const buffer = await readFile((await download.path())!);
  expect(buffer.includes('angular.json')).toBe(true);
  expect(buffer.includes('main.ts')).toBe(true);
  expect(buffer.includes('page.component.ts')).toBe(true);
  expect(buffer.includes('styles.css')).toBe(true);
});

test('exportar JSON: descarga el diseño editable', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe('landing-clasica.json');
  const filePath = await download.path();
  const content = JSON.parse(await readFile(filePath!, 'utf8')) as { version: number };
  expect(content.version).toBe(1);
});

test('autoguardado: la galería ofrece reanudar el diseño', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Autosave con debounce de300ms.
  await page.waitForTimeout(700);

  await page.getByRole('button', { name: /Plantillas/ }).click();
  await expect(page.getByText('Tienes un diseño guardado:')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descartar' })).toBeVisible();
});

test('catálogo ampliado: nuevas plantillas de sección', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Línea de tiempo: badges de año con sus hitos en la preview.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Nuestra historia/ }).click();
  await expect(preview(page).getByText('2019', { exact: true })).toBeVisible();
  await expect(preview(page).getByText('2022', { exact: true })).toBeVisible();

  // Sobre nosotros: imagen + relato en dos columnas.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Sobre nosotros/ }).click();
  await expect(preview(page).getByText('Un equipo pequeño con grandes ideas')).toBeVisible();

  // Precios con dos planes: el plan destacado lleva su CTA.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Precios \(2 planes\)/ }).click();
  await expect(preview(page).getByText('Básico')).toBeVisible();
  // El mismo CTA ya existe en la landing: el nuevo es el último de la página.
  await expect(preview(page).getByText('Elegir Pro').last()).toBeVisible();

  // FAQ a dos columnas: las seis preguntas se pintan.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Preguntas frecuentes \(2 columnas\)/ }).click();
  await expect(preview(page).getByText('¿Cuánto tarda?')).toBeVisible();
});

test('nuevas primitivas: avisos, progreso y valoración desde el catálogo', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Las filas/columnas del árbol solo se despliegan con la sección activa.
  await page.getByRole('button', { name: /^Sección 1$/ }).click();

  // Añadir tres de las nuevas primitivas (cada clic cambia el panel a la
  // ficha del componente: se vuelve a seleccionar la columna entre clics).
  for (const label of ['+ Aviso destacado', '+ Barra de progreso', '+ Valoración']) {
    await page
      .getByRole('button', { name: /^Columna · \d+\/12$/ })
      .first()
      .click();
    await page.getByRole('button', { name: label }).click();
  }

  // Se renderizan en la preview con su semántica accesible.
  await expect(
    preview(page).getByText('Escribe aquí el aviso que quieras destacar.'),
  ).toBeVisible();
  await expect(preview(page).getByRole('progressbar')).toBeVisible();
  // (Los testimonios de la landing también exponen "5 de5 estrellas": se
  // localiza la nueva por la clase de su módulo de estilos.)
  const stars = preview(page).locator('[class*="Rating-module"][role="img"]');
  await expect(stars).toHaveAttribute('aria-label', '5 de 5 estrellas');
  await expect(stars).toContainText('★★★★★');

  // El panel de la última ficha expone los controles propios del tipo.
  await expect(page.getByRole('button', { name: 'Eliminar componente' })).toBeVisible();
});

test('segunda tanda: masonry, pasos y tarjeta giratoria', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Mismo flujo que la primera tanda: sección activa → columna → chips.
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  for (const label of ['+ Galería masonry', '+ Pasos', '+ Tarjeta que gira']) {
    await page
      .getByRole('button', { name: /^Columna · \d+\/12$/ })
      .first()
      .click();
    await page.getByRole('button', { name: label }).click();
  }

  // Se pintan en la preview con sus valores por defecto.
  await expect(preview(page).locator('[class*="Masonry-module"] img')).toHaveCount(1);
  await expect(preview(page).getByText('Paso uno')).toBeVisible();
  await expect(preview(page).getByText('Anverso')).toBeVisible();

  // La ficha del flipCard expone sus campos propios en el panel.
  await expect(page.getByRole('textbox', { name: 'Título (anverso)' })).toBeVisible();
});

test('pestañas sin JavaScript: cambian con el CSS nativo', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Sección con pestañas desde el catálogo.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Contenido en pestañas/ }).click();

  // La primera pestaña está activa por defecto (defaultChecked).
  const tabs = preview(page).locator('[class*="Tabs-module"]');
  await expect(tabs.getByText('Todo lo que incluye')).toBeVisible();

  // Clic en la segunda pestaña: el radio marca y el CSS :checked muestra
  // su panel — cero JavaScript en la página.
  await tabs.getByText('Precios', { exact: true }).click();
  await expect(tabs.getByText('Planes simples')).toBeVisible();
  await expect(tabs.getByText('Todo lo que incluye')).toBeHidden();
  await expect(
    preview(page).locator('[class*="Tabs-module"][class*="radio"]').nth(1),
  ).toBeChecked();
});

test('carrusel de tarjetas y buscador sin JavaScript', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Carrusel de opiniones: navegar con la flecha cambia la tarjeta activa.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Opiniones en carrusel/ }).click();
  const carousel = preview(page).locator('[class*="CardCarousel-module"]');
  await expect(
    carousel.getByText('Nos entregaron la web en dos semanas y el tráfico se duplicó.'),
  ).toBeVisible();
  await carousel.getByRole('button', { name: 'Tarjeta siguiente' }).click();
  await expect(
    carousel.getByText('El editor es tan simple que mi equipo publica sin llamarme.'),
  ).toBeVisible();

  // Buscador: landmark role=search con campo y botón (el envío es GET puro).
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  await page
    .getByRole('button', { name: /^Columna · \d+\/12$/ })
    .first()
    .click();
  await page.getByRole('button', { name: '+ Buscador' }).click();
  const search = preview(page).getByRole('search');
  await expect(search).toBeVisible();
  await expect(search.locator('input[name="q"]')).toBeVisible();
  await expect(search.locator('button[type="submit"]')).toBeVisible();
});

test('hover magnético y parallax: llegan al elemento en la preview', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Seleccionar el titular del hero: la ficha de componente incluye el
  // picker de entrada + hover (el de sección es solo de entrada).
  await preview(page).getByRole('heading', { level: 1 }).first().click();

  // El picker viene plegado tras el botón "✨ Animaciones".
  await page.getByRole('button', { name: /Animaciones/ }).click();

  // Aplicar el hover magnético: el atributo data-hover llega al elemento.
  await page.getByRole('button', { name: 'Magnético' }).click();
  await expect(preview(page).locator('[data-hover="magnetic"]').first()).toBeVisible();

  // Cambiar a parallax: mismo slot, otro efecto.
  await page.getByRole('button', { name: 'Parallax de puntero' }).click();
  await expect(preview(page).locator('[data-hover="parallax"]').first()).toBeVisible();
  await expect(preview(page).locator('[data-hover="magnetic"]')).toHaveCount(0);

  // Efectos orgánicos y ópticos: tentáculos, líquido y ventana de lupa.
  for (const [chip, type] of [
    ['Tentáculos', 'tentacles'],
    ['Líquido', 'liquid'],
    ['Ventana de lupa', 'lens'],
  ] as const) {
    await page.getByRole('button', { name: chip }).click();
    await expect(preview(page).locator(`[data-hover="${type}"]`).first()).toBeVisible();
  }
  await expect(preview(page).locator('[data-hover="parallax"]')).toHaveCount(0);
});

test('mega menú con columnas y nuevas plantillas de página', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Cambiar la composición del menú a "Mega menú".
  await page.getByRole('button', { name: /Menú superior/ }).click();
  await page.getByRole('combobox', { name: 'Composición' }).selectOption('mega');

  // El menú de la plantilla no trae submenús: se añade uno al primer
  // elemento desde el editor (el panel solo se aplica con children).
  await page.getByRole('button', { name: '+ Añadir subelemento' }).first().click();

  // El panel existe pero oculto con el menú cerrado; al abrir el burger
  // (iframe estrecho <1024px) el submenú del mega se despliega en
  // columnas. El scope al <header> evita el "Funciones" del pie.
  const mega = preview(page).locator('[class*="dropdownMega"]').first();
  await expect(mega).toBeHidden();
  await preview(page).getByRole('button', { name: 'Abrir menú' }).click();
  await expect(mega).toBeVisible();

  // Añadir la página desde el catálogo de páginas.
  await page.getByRole('button', { name: /Añadir página/ }).click();
  await page.getByRole('button', { name: /Preguntas frecuentes/ }).click();
  await expect(treeRow(page, '/faq')).toBeVisible();
});

test('hero a pantalla completa con titular typewriter', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Nueva sección desde el catálogo: hero de altura completa.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Hero a pantalla completa/ }).click();

  // El panel de la sección expone la altura de pantalla completa.
  await expect(page.getByRole('combobox', { name: 'Altura' })).toHaveValue('screen');

  // La sección nueva ya está en la preview (clase screen) y ocupa exactamente
  // el alto del viewport. El gate por clase evita medir el hero anterior
  // mientras el preview aún no se re-renderiza.
  const hero = preview(page).locator('section[data-kind="hero"]').last();
  await expect(hero).toHaveClass(/screen/);
  const dims = await hero.evaluate((el) => ({
    minHeight: parseFloat(getComputedStyle(el).minHeight),
    viewport: el.ownerDocument.defaultView?.innerHeight ?? 0,
  }));
  expect(Math.abs(dims.minHeight - dims.viewport)).toBeLessThanOrEqual(1);

  // El titular se escribe letra a letra (entrada "Máquina de escribir").
  const title = preview(page).locator('.dsg-entrance--typewriter');
  await title.scrollIntoViewIfNeeded();
  await expect(title).toBeVisible();
  await expect(title).toHaveAttribute('data-typing');
  await expect(title).toHaveText('De la idea a la web en un solo lugar');
});

test('efectos cinematográficos: golpe de zoom y parallax de scroll', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  //1. Sección → "Parallax de scroll": las filas se desplazan a distinta
  // velocidad al cruzar el viewport (CSS scroll-driven, sin JS).
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  await page.getByRole('combobox', { name: 'Parallax de scroll' }).selectOption('si');
  await expect(preview(page).locator('section').first()).toHaveClass(/parallax/);

  //2. Titular → entrada cinematográfica "Golpe de zoom" (estilo Higgsfield).
  await preview(page).getByRole('heading', { level: 1 }).first().click();
  await page.getByRole('button', { name: /Animaciones/ }).click();
  await page.getByRole('button', { name: 'Golpe de zoom' }).click();
  await expect(preview(page).getByRole('heading', { level: 1 }).first()).toHaveClass(
    /dsg-entrance--zoom-punch/,
  );

  // Cambiar a Temblor de cámara: mismo slot, otro efecto.
  await page.getByRole('button', { name: 'Temblor de cámara' }).click();
  await expect(preview(page).getByRole('heading', { level: 1 }).first()).toHaveClass(
    /dsg-entrance--shake/,
  );
  await expect(preview(page).locator('.dsg-entrance--zoom-punch')).toHaveCount(0);

  // Y a Glitch (bandas interferidas): otra entrada cinematográfica.
  await page.getByRole('button', { name: 'Glitch' }).click();
  await expect(preview(page).getByRole('heading', { level: 1 }).first()).toHaveClass(
    /dsg-entrance--glitch-in/,
  );

  // Y "Máscara": revelado con círculo creciente.
  await page.getByRole('button', { name: 'Máscara' }).click();
  await expect(preview(page).getByRole('heading', { level: 1 }).first()).toHaveClass(
    /dsg-entrance--mask-in/,
  );
});

test('collage con parallax desde el catálogo de secciones', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Collage con parallax/ }).click();

  // La preview pinta las piezas con su slot, rotación y profundidad.
  const collage = preview(page).locator('[class*="Collage-module"]').first();
  await expect(collage.locator('figure')).toHaveCount(4);
  await expect(collage.locator('figure').first()).toHaveAttribute('style', /--rot: -6deg/);
  await expect(collage.locator('figure').first()).toHaveAttribute('style', /--depth: 0.85/);
  await expect(
    preview(page).getByRole('heading', { name: 'Un collage que reacciona a tu ratón' }),
  ).toBeVisible();
});

test('iluminación: el slider de intensidad baja la capa de luz', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await page.getByRole('button', { name: /Diseño —/ }).click();

  await page.getByRole('combobox', { name: 'Iluminación' }).selectOption('golden-hour');
  const root = preview(page).locator('.dsg-root');
  const opacity = () =>
    root.evaluate((el) => getComputedStyle(el).getPropertyValue('--lighting-opacity').trim());

  // Default: plena intensidad.
  await expect.poll(opacity).toBe('1');

  // Bajar a50% → la capa se pinta al0.5 (el preset multiplica por esto).
  const slider = page.locator('label').filter({ hasText: 'Intensidad' }).getByRole('slider');
  await slider.fill('50');
  await slider.evaluate((el) => el.blur()); // SliderNumberField confirma en blur
  await expect.poll(opacity).toBe('0.5');

  // Sin iluminación global desaparece el atributo del raíz, pero la
  // variable queda: la heredan las luces por sección/botón.
  await page.getByRole('combobox', { name: 'Iluminación' }).selectOption('none');
  await expect(root).not.toHaveAttribute('data-lighting', /./);
  await expect.poll(opacity).toBe('0.5');
});

test('iluminación por sección: la luz se aplica solo a esa sección', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Seleccionar la primera sección en el árbol.
  await page.getByRole('button', { name: /^Sección 1/ }).click();
  const select = page.getByRole('combobox', { name: 'Luz sobre esta sección' });
  await expect(select).toBeVisible();

  const section = preview(page).locator('[data-node="section"]').first();
  await expect(section).not.toHaveAttribute('data-lighting', /./);

  await select.selectOption('golden-hour');
  await expect(section).toHaveAttribute('data-lighting', 'golden-hour');

  // Otras secciones no reciben la luz.
  const others = preview(page).locator('[data-node="section"]');
  expect(await others.count()).toBeGreaterThan(1);
  await expect(others.nth(1)).not.toHaveAttribute('data-lighting', /./);

  // Volver a none → el atributo desaparece.
  await select.selectOption('none');
  await expect(section).not.toHaveAttribute('data-lighting', /./);
});

test('buscador por tono en paletas: filtra y ordena por cercanía', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await page.getByRole('button', { name: 'Paletas', exact: true }).click();

  const cards = page.locator('[class*="paletteGrid"] button');
  const total = await cards.count();
  expect(total).toBeGreaterThan(10);

  // Chips de tono del arcoíris (tonos reales del catálogo).
  const group = page.getByRole('group', { name: 'Tonalidades del catálogo' });
  await expect(group.getByRole('button', { name: 'rojo', exact: true })).toBeVisible();

  // Filtrar por rojo: menos paletas (hay sin rojo) y chip activo.
  await group.getByRole('button', { name: 'rojo', exact: true }).click();
  const filtered = await cards.count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(total);
  await expect(group.getByRole('button', { name: 'rojo', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Quitar el tono → vuelve al catálogo completo.
  await group.getByRole('button', { name: 'quitar tono ✕' }).click();
  expect(await cards.count()).toBe(total);
});

test('estilos visuales: preset cyberpunk en el tema', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // El selector vive en la barra de pestañas: visible sin abrir ninguna.
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('cyberpunk');
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-style', 'cyberpunk');

  // Sigue visible en otras pestañas del panel global (no está escondido
  // detrás de "Diseño").
  await page.getByRole('button', { name: 'Paletas', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Estilo visual' })).toBeVisible();

  // Volver a limpio: el atributo desaparece.
  await page.getByRole('button', { name: 'Diseño', exact: true }).click();
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('clean');
  await expect(preview(page).locator('.dsg-root')).not.toHaveAttribute('data-style', /./);

  // Y a Graffiti: etiqueta torcida con sombra de aerosol (tanda nueva).
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('graffiti');
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-style', 'graffiti');

  // Y a Anime: contorno de tinta y trama diagonal (segunda tanda).
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('anime');
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-style', 'anime');
  await page.getByRole('combobox', { name: 'Estilo visual' }).selectOption('clean');
  await expect(preview(page).locator('.dsg-root')).not.toHaveAttribute('data-style', /./);

  // Iluminación fotográfica: hora dorada pinta su capa sobre el diseño.
  await page.getByRole('combobox', { name: 'Iluminación' }).selectOption('golden-hour');
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-lighting', 'golden-hour');

  // Y rembrandt: otra luz, mismo mecanismo.
  await page.getByRole('combobox', { name: 'Iluminación' }).selectOption('rembrandt');
  await expect(preview(page).locator('.dsg-root')).toHaveAttribute('data-lighting', 'rembrandt');

  // Volver a none: el atributo desaparece.
  await page.getByRole('combobox', { name: 'Iluminación' }).selectOption('none');
  await expect(preview(page).locator('.dsg-root')).not.toHaveAttribute('data-lighting', /./);
});

test('película con scroll: los fotogramas avanzan con el scroll', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Película con scroll/ }).click();

  // Estructura: raíz con data-index, escenario sticky y5 fotogramas
  // (el primero visible, el resto apagados).
  const seq = preview(page).locator('[class*="FrameSequence-module"]').first();
  await expect(seq).toHaveAttribute('data-index', '0');
  await expect(seq.locator('img')).toHaveCount(5);
  await expect(seq.locator('img').first()).toHaveCSS('opacity', '1');
  await expect(seq.locator('img').nth(1)).toHaveCSS('opacity', '0');

  // Avanzar el scroll del contenedor → el índice de fotograma cambia.
  await seq.scrollIntoViewIfNeeded();
  await seq.evaluate((el) => {
    // Busca el contenedor con scroll; si no lo hay, scrollea el documento.
    let node = el.parentElement;
    let scroller: Element | null = null;
    while (node) {
      const overflowY = getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        scroller = node;
        break;
      }
      node = node.parentElement;
    }
    const doc = document.scrollingElement;
    const scrollTop = scroller ? scroller.scrollTop : (doc?.scrollTop ?? 0);
    const sTop = scroller ? scroller.getBoundingClientRect().top : 0;
    const eRect = el.getBoundingClientRect();
    const contentTop = scrollTop + eRect.top - sTop;
    const range = eRect.height - window.innerHeight;
    const target = Math.max(0, contentTop - sTop + range * 0.3);
    if (scroller) scroller.scrollTop = target;
    else if (doc) doc.scrollTop = target;
  });
  await expect.poll(() => seq.getAttribute('data-index')).toBe('1');
  await expect(seq.locator('img').nth(1)).toHaveCSS('opacity', '1');
});

test('cuatro componentes del reel: espiral, cinta, retrato y vista previa', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Añadir los cuatro desde la primera columna (cada clic cambia la ficha;
  // la cinta va la ÚLTIMA para que su ficha quede abierta en el panel).
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  for (const label of [
    '+ Galería en espiral',
    '+ Retrato de partículas',
    '+ Vista previa al pasar',
    '+ Cinta de medios',
  ]) {
    await page
      .getByRole('button', { name: /^Columna · \d+\/12$/ })
      .first()
      .click();
    await page.getByRole('button', { name: label }).click();
  }

  // Espiral:3 piezas por defecto con su posición calculada.
  const spiral = preview(page).locator('[class*="SpiralGallery-module"]').first();
  await expect(spiral.locator('figure')).toHaveCount(3);

  // Cinta: pista duplicada (2 ítems ×2) y el primer ítem convertido en
  // vídeo desde su ficha (que queda abierta en el panel).
  const ribbon = preview(page).locator('[class*="MediaRibbon-module"]').first();
  await expect(ribbon.locator('img, video')).toHaveCount(4);
  await page.locator('[aria-label="Elementos de la cinta"]').getByRole('checkbox').first().check();
  await expect(ribbon.locator('video')).toHaveCount(2);

  // Retrato: monta su lienzo (la imagen base queda debajo como fallback).
  await expect(preview(page).locator('[class*="ParticlePortrait-module"] canvas')).toBeVisible();

  // Vista previa: al pasar por un enlace aparece su caja flotante.
  const previewList = preview(page).locator('[class*="HoverPreview-module"]').first();
  await expect(previewList).not.toHaveAttribute('data-active', /./);
  await previewList.getByRole('link').first().hover();
  await expect(previewList).toHaveAttribute('data-active', '0');
  await expect(previewList.locator('div[class*="__preview"]')).toBeVisible();
});

test('vídeo con scroll-cámara (scrub)', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Añadir un vídeo a la primera columna y activarle el scrub.
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  await page
    .getByRole('button', { name: /^Columna · \d+\/12$/ })
    .first()
    .click();
  await page.getByRole('button', { name: '+ Vídeo' }).click();
  await page.getByRole('checkbox', { name: /Reproducir con el scroll/ }).check();

  // El reproductor queda marcado: el scroll moverá su tiempo.
  await expect(preview(page).locator('figure[data-scrub="true"]')).toBeVisible();
});

test('multi-página: starter con páginas y cambio entre ellas', async ({ page }) => {
  // Arranque directo desde la landing (?start=ecommerce).
  await page.goto('/builder?start=ecommerce');

  // El editor abre directo con las páginas del starter en el árbol.
  await expect(page.getByRole('button', { name: /Inicio/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Tienda/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Planes y precios/ })).toBeVisible();

  // La portada se muestra primero (home del starter ecommerce).
  await expect(
    preview(page).getByRole('heading', { name: 'Tu tienda, lista para vender' }),
  ).toBeVisible();

  // Cambiar de página actualiza árbol y preview. Clic en la zona del texto:
  // el centro exacto de la fila cae sobre los botones mini (✎ ⧉ ↑ ↓ ✕).
  await page.getByRole('button', { name: /📄 Tienda/ }).click({ position: { x: 12, y: 12 } });
  await expect(page.getByText('Secciones · Tienda')).toBeVisible();
  await expect(
    preview(page).getByRole('heading', { name: 'Descubre nuestros productos' }),
  ).toBeVisible();
  await expect(page.getByText('Página · Tienda')).toBeVisible();
  await expect(page.getByText('/tienda', { exact: true })).toBeVisible();

  // Volver a la portada.
  await page.getByRole('button', { name: /🏠 Inicio/ }).click();
  await expect(
    preview(page).getByRole('heading', { name: 'Tu tienda, lista para vender' }),
  ).toBeVisible();

  // Añadir una página nueva desde el catálogo de presets.
  await page.getByRole('button', { name: /Añadir página/ }).click();
  await page.getByRole('button', { name: /Galería/ }).click();
  await expect(page.getByRole('button', { name: /Galería/ })).toBeVisible();
  await expect(preview(page).getByRole('heading', { name: 'Galería', exact: true })).toBeVisible();

  // La página nueva queda seleccionada con su formulario (nombre y ruta).
  await expect(page.getByText('Página · Galería')).toBeVisible();
  await expect(page.getByText('/galeria', { exact: true })).toBeVisible();

  // Reordenar: subir «Galería» una posición (por encima de «Contacto»).
  const galeriaRow = treeRow(page, '/galeria');
  await galeriaRow.getByRole('button', { name: 'Mover arriba' }).click();
  const pageOrder = await page.getByRole('button').allTextContents();
  const galleryIndex = pageOrder.findIndex((text) => text.includes('/galeria'));
  const contactIndex = pageOrder.findIndex((text) => text.includes('/contacto'));
  expect(galleryIndex).toBeGreaterThan(-1);
  expect(contactIndex).toBeGreaterThan(-1);
  expect(galleryIndex).toBeLessThan(contactIndex);

  // Eliminar la página (✕ del árbol) confirmando el diálogo.
  page.once('dialog', (dialog) => dialog.accept());
  await galeriaRow.getByRole('button', { name: 'Eliminar página' }).click();
  await expect(page.getByRole('button', { name: /Galería/ })).toHaveCount(0);
});

test('componentes nuevos: formulario de contacto y cuenta atrás', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Formulario de contacto desde el catálogo de secciones.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Formulario de contacto/ }).click();
  await expect(page.getByText(/Sección \d+ · Contacto/)).toBeVisible();

  // Se renderiza en la preview (iframe) y, relleno, su envío muestra la confirmación.
  await preview(page).locator('input[name="name"]').fill('Ana');
  await preview(page).locator('input[name="email"]').fill('ana@ejemplo.com');
  await preview(page).locator('textarea[name="message"]').fill('Hola, quiero información.');
  await preview(page).getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  // (también aparece el role=status "Compiling…" de Next en dev: filtramos).
  await expect(preview(page).getByRole('status').filter({ hasText: 'Gracias' })).toBeVisible();

  // Cuenta atrás: reloj en vivo con las cuatro unidades.
  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Cuenta atrás/ }).click();
  await expect(preview(page).getByRole('timer')).toBeVisible();
  await expect(preview(page).getByText('Días', { exact: true })).toBeVisible();
  await expect(preview(page).getByText('Seg', { exact: true })).toBeVisible();
});

test('drag & drop reordena secciones en el árbol', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Ojo: las etiquetas "Sección N" son posicionales (siempre renumeran), así
  // que la prueba comprueba el TIPO de la sección que ocupa cada posición.
  // Antes: el hero es la primera entrada.
  await page.getByRole('button', { name: /^Sección 1/ }).click();
  await expect(page.getByText('Sección 1 · Hero')).toBeVisible();

  // Arrastrar el hero sobre la tercera entrada (Precios): queda a su lado.
  await page
    .getByRole('button', { name: /^Sección 1/ })
    .dragTo(page.getByRole('button', { name: /^Sección 3/ }));

  // Después: la primera es Funciones y el hero ocupa la tercera posición.
  await page.getByRole('button', { name: /^Sección 1/ }).click();
  await expect(page.getByText('Sección 1 · Funciones')).toBeVisible();
  await page.getByRole('button', { name: /^Sección 3/ }).click();
  await expect(page.getByText('Sección 3 · Hero')).toBeVisible();
});

test('historial visual: pasos etiquetados y salto a cualquier estado', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Dos cambios seguidos desde el catálogo de secciones.
  for (const _step of [1, 2]) {
    await page.getByRole('button', { name: /Añadir sección/ }).click();
    await page.getByRole('button', { name: /Sección simple/ }).click();
  }
  await expect(page.getByRole('button', { name: /^Sección 7/ })).toBeVisible();

  // Seleccionar el diseño global para ver el panel con las pestañas.
  await page.getByRole('button', { name: /Diseño —/ }).click();

  // La pestaña Historial lista cada paso con su etiqueta y hora.
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const rows = page.locator('ol').filter({ hasText: 'Estado inicial' }).getByRole('button');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Añadir sección');
  await expect(rows.first()).toContainText('●'); // estado actual

  // Clic en el paso más antiguo → volvemos al diseño original (5 secciones).
  await rows.last().click();
  await expect(page.getByRole('button', { name: /^Sección 7/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Sección 5/ })).toBeVisible();

  // Clic en el paso más reciente → reaparecen las7 secciones.
  await rows.first().click();
  await expect(page.getByRole('button', { name: /^Sección 7/ })).toBeVisible();
});

test('duplicar sección selecciona la copia en el panel', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Duplicar la primera sección (hero) desde el árbol.
  await treeRow(page, 'Sección 1').getByRole('button', { name: 'Duplicar sección' }).click();

  // La copia queda en la posición2 y seleccionada: el panel muestra su tipo.
  await expect(page.getByText('Sección 2 · Hero')).toBeVisible();
});

test('copiar y pegar sección entre páginas con el portapapeles', async ({ page }) => {
  await page.goto('/builder?start=ecommerce');

  //1. Seleccionar el hero de la portada y copiarlo al portapapeles.
  await page.getByRole('button', { name: /^Sección 1/ }).click();
  await expect(page.getByText('Sección 1 · Hero')).toBeVisible();
  await page.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect(page.getByRole('button', { name: '✓ Copiado' })).toBeVisible();

  //2. Cambiar a la página Tienda y pegar: entra al FINAL de ESTA página.
  await page.getByRole('button', { name: /📄 Tienda/ }).click({ position: { x: 12, y: 12 } });
  await expect(page.getByText('Secciones · Tienda')).toBeVisible();
  const before = await page.getByRole('button', { name: /^Sección \d+/ }).count();
  expect(before).toBeGreaterThan(0);

  await page.getByRole('button', { name: /Pegar sección/ }).click();
  await expect(page.getByRole('button', { name: /^Sección \d+/ })).toHaveCount(before + 1);

  // La copia queda seleccionada (panel con su número) y se renderiza en la preview.
  await expect(page.getByText(new RegExp(`Sección ${before + 1} ·`))).toBeVisible();
  await expect(
    preview(page).getByRole('heading', { name: 'Tu tienda, lista para vender' }),
  ).toBeVisible();

  //3. Portapapeles con basura: se rechaza con aviso en lugar de romper el spec.
  const dialogs: string[] = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    void dialog.accept();
  });
  await page.evaluate(() => navigator.clipboard.writeText('esto no es una sección'));
  await page.getByRole('button', { name: /Pegar sección/ }).click();
  await expect.poll(() => dialogs.length).toBeGreaterThan(0);
  expect(dialogs.at(-1)).toContain('no contiene una sección');
  await expect(page.getByRole('button', { name: /^Sección \d+/ })).toHaveCount(before + 1);
});

test('árbol de páginas: renombrar y duplicar desde el árbol', async ({ page }) => {
  await page.goto('/builder?start=ecommerce');

  // La fila de la página Tienda (contenedor del árbol con sus botones mini).
  const tienda = treeRow(page, '📄 Tienda');
  await expect(tienda).toBeVisible();

  //1. Renombrar con el prompt del navegador.
  page.once('dialog', (dialog) => dialog.accept('Catálogo'));
  await tienda.getByRole('button', { name: 'Renombrar página' }).click();
  const catalogo = treeRow(page, '📄 Catálogo');
  await expect(catalogo).toBeVisible();
  await expect(catalogo).toContainText('/tienda');

  //2. Duplicar: copia con ruta única (/tienda-2) que queda como página activa.
  await catalogo.getByRole('button', { name: 'Duplicar página' }).click();
  const copia = treeRow(page, 'Catálogo (copia)');
  await expect(copia).toBeVisible();
  await expect(copia).toContainText('/tienda-2');
  await expect(page.getByText('Secciones · Catálogo (copia)')).toBeVisible();

  //3. El borrado pide confirmación y se cancela: la página sigue ahí.
  page.once('dialog', (dialog) => dialog.dismiss());
  await copia.getByRole('button', { name: 'Eliminar página' }).click();
  await expect(treeRow(page, 'Catálogo (copia)')).toBeVisible();
});

test('combinaciones de color para botones con la paleta', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Panel de cabecera desde el árbol (el CTA se edita ahí).
  await page.getByRole('button', { name: /Menú superior/ }).click();

  // La plantilla ya trae CTA; si no, se añade.
  if (!(await page.getByRole('radio', { name: 'Negro' }).isVisible())) {
    await page.getByRole('button', { name: /Añadir botón/ }).click();
  }

  // Chip "Negro": la preview real del CTA del panel se pinta de negro.
  await page.getByRole('radio', { name: 'Negro' }).click();
  const cta = page.locator('[class*="ctaPreview"] a');
  await expect(cta).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(page.getByRole('radio', { name: 'Negro' })).toHaveAttribute('aria-checked', 'true');

  // Chip "Paleta": quita el color propio y el botón vuelve al color del tema.
  await page.getByRole('radio', { name: 'Paleta' }).click();
  await expect(page.getByRole('radio', { name: 'Paleta' })).toHaveAttribute('aria-checked', 'true');
  await expect(cta).not.toHaveCSS('background-color', 'rgb(0, 0, 0)');
});

test('pie con filas múltiples de columnas', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Panel del pie desde el árbol.
  await page.getByRole('button', { name: /Pie de página/ }).click();

  // Añadir una segunda fila con SU columna dentro.
  await page.getByRole('button', { name: /Añadir fila/ }).click();
  const fila2 = page.getByRole('group', { name: 'Fila 2' });
  await expect(fila2).toBeVisible();
  await fila2.getByRole('button', { name: /Añadir columna/ }).click();

  // Título de la columna nueva (el TextField confirma al salir con Tab).
  await fila2.getByRole('textbox').first().fill('Tienda física');
  await page.keyboard.press('Tab');

  // La preview pinta las columnas en DOS grids de fila, con la columna nueva.
  const grids = preview(page).locator('footer [class*="columns"]');
  await expect(grids).toHaveCount(2);
  await expect(preview(page).getByRole('navigation', { name: 'Tienda física' })).toBeVisible();

  // Reordenar filas: subir la2 → el orden de los grids se invierte.
  await fila2.getByRole('button', { name: 'Subir la fila 2' }).click();
  await expect(preview(page).locator('footer nav').first()).toHaveAttribute(
    'aria-label',
    'Tienda física',
  );

  // Eliminar la fila: la preview vuelve a un solo grid.
  await fila2.getByRole('button', { name: 'Eliminar la fila 2' }).click();
  await expect(grids).toHaveCount(1);
});

test('pie con barra legal editable', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Panel del pie desde el árbol.
  await page.getByRole('button', { name: /Pie de página/ }).click();

  // Añadir un enlace legal y nombrarlo (el TextField confirma al salir con Tab).
  await page.getByRole('button', { name: '+ Añadir enlace legal' }).click();
  const list = page.locator('[aria-label="Enlaces legales"]');
  await list.getByRole('textbox').first().fill('Privacidad');
  await page.keyboard.press('Tab');

  // La preview pinta la barra legal en la parte inferior del pie.
  const legal = preview(page).locator('footer nav[aria-label="Legal"]');
  await expect(legal).toBeVisible();
  await expect(legal.getByRole('link', { name: 'Privacidad' })).toBeVisible();
});

test('fondo interactivo: seguidor de cursor', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  // Fondo de la primera sección: interactivo con el nuevo efecto.
  await page.getByRole('button', { name: /^Sección 1$/ }).click();
  await page.getByRole('combobox', { name: 'Tipo de fondo' }).selectOption('interactive');
  await page.getByRole('combobox', { name: 'Efecto', exact: true }).selectOption('cursor-follower');

  // La sección marca el efecto y su capa pinta el orbe persiguible.
  const section = preview(page).locator('section[data-effect="cursor-follower"]');
  await expect(section).toBeVisible();
  const layer = section.locator('[data-effect="cursor-follower"]');
  await expect(layer.locator('[class*="followerOrb"]')).toBeVisible();

  // Al pasar el ratón por la sección, la capa registra la posición puntero.
  await section.hover();
  const spotX = await layer.evaluate((el) => el.style.getPropertyValue('--spot-x'));
  expect(spotX).toMatch(/px$/);

  // Cambiar a rastro térmico: canvas con el rastro de calor del cursor.
  await page.getByRole('combobox', { name: 'Efecto', exact: true }).selectOption('thermal-trail');
  await expect(preview(page).locator('canvas[data-effect="thermal-trail"]')).toBeVisible();
});

test('comparativa de planes desde el catálogo de secciones', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  await page.getByRole('button', { name: /Añadir sección/ }).click();
  await page.getByRole('button', { name: /Comparativa de planes/ }).click();

  // La preview pinta la tabla con los planes y las celdas ✓/✗.
  const table = preview(page).locator('table').last();
  await expect(table).toBeVisible();
  await expect(table.getByRole('columnheader', { name: /Pro/ })).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Ilimitados', exact: true }).first()).toBeVisible();
  await expect(table.getByRole('cell', { name: '✓', exact: true }).first()).toBeVisible();
  await expect(table.getByRole('rowheader', { name: 'Exportación sin marca' })).toBeVisible();
});

test('tercera tanda: antetítulo y tarjeta inclinada', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  await page.getByRole('button', { name: /^Sección 1$/ }).click();

  // Cada clic cambia el panel a la ficha del componente: se vuelve a
  // seleccionar la columna entre clics (mismo patrón que la primera tanda).
  for (const label of ['+ Antetítulo', '+ Tarjeta inclinada']) {
    await page
      .getByRole('button', { name: /^Columna · \d+\/12$/ })
      .first()
      .click();
    await page.getByRole('button', { name: label }).click();
  }

  // Se renderizan en la preview con su contenido por defecto.
  const kicker = preview(page).locator('[class*="Kicker-module"]');
  await expect(kicker).toHaveText('Novedades');
  const tilt = preview(page).locator('article[class*="TiltCard-module"]');
  await expect(tilt).toContainText('Tarjeta inclinada');
  await expect(tilt).toContainText('Gira hacia el puntero en 3D');
});

test('marketplace: instalar plantilla desde un enlace raw', async ({ page }) => {
  await page.goto('/builder');

  //1. La API rechaza el enlace: el error se muestra sin salir de la galería.
  await page.route('**/api/install', (route) =>
    route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ errors: ['Solo se aceptan enlaces raw de GitHub.'] }),
    }),
  );
  await page.getByLabel('Enlace de la plantilla').fill('https://evil.example.com/plantilla.json');
  await page.getByRole('button', { name: 'Instalar' }).click();
  await expect(page.locator('[class*="installError"]')).toHaveText(
    'Solo se aceptan enlaces raw de GitHub.',
  );
  await expect(page.getByRole('heading', { name: 'Elige por dónde empezar' })).toBeVisible();

  //2. Enlace válido: la galería se cierra y el editor pinta el diseño instalado.
  await page.unroute('**/api/install');
  await page.route('**/api/install', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        spec: {
          version: 1,
          meta: { name: 'Comunidad' },
          theme: {
            palette: {
              primary: '#6C5CE7',
              secondary: '#00CEC9',
              accent: '#FD79A8',
              background: '#FFFFFF',
              surface: '#F5F5F7',
            },
          },
          sections: [
            {
              id: 's-instalada',
              rows: [
                {
                  id: 'f-instalada',
                  columns: [
                    {
                      id: 'c-instalada',
                      components: [
                        {
                          type: 'heading',
                          id: 'h-instalada',
                          text: 'Instalado desde la comunidad',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    }),
  );
  await page
    .getByLabel('Enlace de la plantilla')
    .fill('https://raw.githubusercontent.com/usuario/repo/main/plantilla.json');
  await page.getByRole('button', { name: 'Instalar' }).click();
  await expect(
    preview(page).getByRole('heading', { name: 'Instalado desde la comunidad' }),
  ).toBeVisible();
});

test('i18n de contenido: traducir un título sin perder el original', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();

  const original = 'Tu idea merece una web increíble';
  const translated = 'You will love this website';

  //1. Seleccionar el título del hero en la preview.
  await preview(page).getByRole('heading', { name: original }).click();

  //2. Cambiar el idioma del sitio a English (panel global → Diseño).
  await page.getByRole('button', { name: /Diseño —/ }).click();
  await page.getByRole('combobox', { name: 'Idioma del sitio' }).selectOption('en');

  //3. Editar el texto del título en inglés.
  await preview(page).getByRole('heading', { name: original }).click();
  const campo = page.getByRole('textbox', { name: 'Texto', exact: true });
  await campo.fill(translated);
  // El textarea confirma al perder el foco (onBlur).
  await campo.press('Tab');

  // La preview muestra la traducción…
  await expect(preview(page).getByRole('heading', { name: translated })).toBeVisible();

  //4. Volver al español: reaparece el contenido original.
  await page.getByRole('button', { name: /Diseño —/ }).click();
  await page.getByRole('combobox', { name: 'Idioma del sitio' }).selectOption('es');
  await expect(preview(page).getByRole('heading', { name: original })).toBeVisible();

  //5. Y reentrando en English conserva la traducción.
  await page.getByRole('combobox', { name: 'Idioma del sitio' }).selectOption('en');
  await expect(preview(page).getByRole('heading', { name: translated })).toBeVisible();

  //6. El panel "Traducir" lista el estado de cada campo y navega al editor.
  await page.getByRole('button', { name: 'Traducir', exact: true }).click();
  await expect(page.getByText(/de \d+ textos traducidos en EN/)).toBeVisible();
  await expect(page.getByText('✓ traducido').first()).toBeVisible();
  await expect(page.getByText('pendiente').first()).toBeVisible();

  // Clic en la fila traducida → abre el formulario del nodo (Propiedades).
  await page.locator('li', { hasText: translated }).getByRole('button').first().click();
  await expect(page.getByRole('heading', { name: 'Propiedades' })).toBeVisible();

  //7. El conmutador ES/EN de la PREVIEW cambia el idioma del sitio.
  await expect(preview(page).getByRole('button', { name: 'ES', exact: true })).toBeVisible();
  await preview(page).getByRole('button', { name: 'ES', exact: true }).click();
  await expect(preview(page).getByRole('heading', { name: original })).toBeVisible();
  await preview(page).getByRole('button', { name: 'EN', exact: true }).click();
  await expect(preview(page).getByRole('heading', { name: translated })).toBeVisible();
});

test('traducción con IA: avisa cuando no está configurada', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await page.getByRole('button', { name: /Diseño —/ }).click();
  await page.getByRole('combobox', { name: 'Idioma del sitio' }).selectOption('en');

  await page.getByRole('button', { name: 'Traducir', exact: true }).click();
  const aiButton = page.getByRole('button', { name: /Traducir \d+ pendientes con IA/ });
  await expect(aiButton).toBeVisible();

  // Sin TRANSLATE_API_KEY en el entorno: mensaje amable (sin variables
  // de entorno) y la traducción manual sigue disponible.
  await aiButton.click();
  await expect(page.getByText('La traducción con IA no está disponible')).toBeVisible();
});

test('visor de CSS: variables del tema, copiar y descargar', async ({ page }) => {
  await page.goto('/builder');
  await page.getByRole('button', { name: /Landing clásica/ }).click();
  await page.getByRole('button', { name: /Diseño —/ }).click();

  await page.getByRole('button', { name: 'CSS', exact: true }).click();

  const code = page.locator('pre');
  await expect(code).toContainText(':root {');
  await expect(code).toContainText('--color-primary:');
  // Los tokens nuevos de estado también se emiten.
  await expect(code).toContainText('--color-success:');
  await expect(code).toContainText('--space-md:');
  await expect(code).toContainText('--font-heading:');

  // Copiar (portapapeles) y descarga del fichero.
  await page.getByRole('button', { name: 'Copiar CSS' }).click();
  await expect(page.getByRole('button', { name: '✓ Copiado' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Descargar tokens.css/ })).toBeVisible();
});

test.describe('viewport de la preview', () => {
  // Ventana ancha para que quepan los768px del tablet dentro del editor.
  test.use({ viewport: { width: 1600, height: 900 } });

  test('tablet y móvil cambian el ancho REAL (las media queries responden al iframe)', async ({
    page,
  }) => {
    await page.goto('/builder');
    await page.getByRole('button', { name: /Landing clásica/ }).click();

    const frame = page.locator('#dsg-preview-frame');
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute('data-viewport', 'desktop');
    const desktop = Math.round((await frame.boundingBox())!.width);

    await page.getByRole('button', { name: /Tablet/ }).click();
    await expect(frame).toHaveAttribute('data-viewport', 'tablet');
    // La transición de ancho dura250ms: esperamos al valor estabilizado.
    await expect
      .poll(async () => Math.round((await frame.boundingBox())!.width))
      .toBe(Math.min(768, desktop));

    await page.getByRole('button', { name: /Móvil/ }).click();
    await expect(frame).toHaveAttribute('data-viewport', 'mobile');
    await expect
      .poll(async () => Math.round((await frame.boundingBox())!.width))
      .toBe(Math.min(375, desktop));

    // Prueba de fidelidad: a375px DENTRO del iframe aparece la hamburguesa
    // (breakpoint ≤1023px). Si las media queries miraran la ventana del
    // navegador (1600px), seguiría oculta: eso demuestra emulación real.
    await expect(preview(page).getByRole('button', { name: 'Abrir menú' })).toBeVisible();

    // Y el contenido sigue vivo dentro del iframe.
    await expect(
      preview(page).getByRole('heading', { name: 'Tu idea merece una web increíble' }),
    ).toBeVisible();
  });
});
