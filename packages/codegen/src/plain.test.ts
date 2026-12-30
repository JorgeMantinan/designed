import { parseDesignSpec } from '@designed/schema';
import type { DesignSpec } from '@designed/schema';
import { exampleDesignSpec, minimalDesignSpec } from '@designed/schema/fixtures';
import { describe, expect, it } from 'vitest';

import type { ExportedProject } from './index';
import { plainFiles } from './plain-files';

function parse(input: unknown): DesignSpec {
  const result = parseDesignSpec(input);
  if (!result.success) throw new Error(result.errors.join('\n'));
  return result.data;
}

/** Spec de ejemplo con página "/tienda", hrefs internos y uploads. */
function buildSpec(mutate?: (input: Record<string, unknown>) => void): DesignSpec {
  const input: Record<string, unknown> = structuredClone(exampleDesignSpec);
  const header = input.header as { items?: { href: string }[]; brand?: Record<string, unknown> };
  const firstItem = header.items?.[0];
  if (firstItem) firstItem.href = '/tienda';
  header.brand = { href: '/' };
  input.pages = [
    {
      id: 'pg-tienda',
      name: 'Tienda',
      path: '/tienda',
      sections: [
        {
          id: 'sec-tienda',
          rows: [
            {
              id: 'fila-tienda',
              columns: [
                {
                  id: 'col-tienda',
                  components: [{ type: 'heading', id: 'tit-tienda', level: 1, text: 'Mi tienda' }],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
  mutate?.(input);
  return parse(input);
}

function contentOf(files: ExportedProject, path: string): string {
  const file = files.find((candidate) => candidate.path === path);
  expect(file, `Falta el archivo ${path}`).toBeDefined();
  return file!.content as string;
}

/** Cambia el PRIMER `src` de imagen que encuentre en cualquier nivel. */
function mutateFirstSrc(node: unknown, replacement: string): boolean {
  if (Array.isArray(node)) {
    for (const item of node) if (mutateFirstSrc(item, replacement)) return true;
    return false;
  }
  if (node !== null && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (typeof record.src === 'string') {
      record.src = replacement;
      return true;
    }
    for (const value of Object.values(record)) if (mutateFirstSrc(value, replacement)) return true;
  }
  return false;
}

/** Aplica un parche al primer objeto con el `id` dado (búsqueda profunda). */
function mutateById(node: unknown, id: string, patch: Record<string, unknown>): boolean {
  if (Array.isArray(node)) return node.some((item) => mutateById(item, id, patch));
  if (node !== null && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record.id === id) {
      Object.assign(record, patch);
      return true;
    }
    return Object.values(record).some((value) => mutateById(value, id, patch));
  }
  return false;
}

describe('plainFiles (export HTML plano)', () => {
  it('genera index.html, styles.css, 404.html y una página por ruta', () => {
    const files = plainFiles(buildSpec());
    expect(files.map((file) => file.path)).toEqual([
      '404.html',
      'index.html',
      'styles.css',
      'tienda.html',
    ]);
  });

  it('funciona con el spec mínimo (sin páginas ni chrome explícito)', () => {
    const files = plainFiles(parse(minimalDesignSpec));
    expect(contentOf(files, 'index.html')).toContain('Hola, mundo');
    expect(contentOf(files, 'styles.css')).toContain('--color-primary');
  });

  it('no emite ningún <script> en todo el proyecto', () => {
    const files = plainFiles(buildSpec());
    for (const file of files) {
      if (file.path.endsWith('.html') || file.path.endsWith('.css')) {
        expect((file.content as string).toLowerCase()).not.toContain('<script');
      }
    }
  });

  it('reescribe los enlaces internos a los ficheros planos', () => {
    const files = plainFiles(buildSpec());
    const html = contentOf(files, 'index.html');
    expect(html).toContain('href="tienda.html"'); // nav → /tienda
    expect(html).toContain('href="index.html"'); // brand → /
    expect(html).toContain('href="#servicios"'); // anclas intactas
    expect(html).toContain('https://github.com/ejemplo'); // externos intactos
  });

  it('escapa el contenido del usuario (nada de marcado inyectado)', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const found = mutateById(input, 'tit-tienda', {
          text: '<img src=x onerror=alert(1)>',
        });
        expect(found).toBe(true);
      }),
    );
    const html = contentOf(files, 'tienda.html');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('reescribe las imágenes subidas a rutas relativas (uploads/)', () => {
    const input: Record<string, unknown> = structuredClone(exampleDesignSpec);
    expect(mutateFirstSrc(input, '/uploads/foto.png')).toBe(true);
    const html = contentOf(plainFiles(parse(input)), 'index.html');
    expect(html).toContain('uploads/foto.png');
    expect(html).not.toContain('"/uploads/foto.png"');
  });

  it('aplica el idioma del diseño (meta.lang + traducciones)', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const meta = input.meta as Record<string, unknown>;
        meta.lang = 'en';
        input.translations = { en: { 'hero-titulo': { text: 'Design without limits' } } };
      }),
    );
    const html = contentOf(files, 'index.html');
    expect(html).toContain('Design without limits');
    expect(html).not.toContain('Diseña tu web sin límites');
    expect(html).toContain('<html lang="en">');
  });

  it('emite HTML semántico: header, main, footer y headings reales', () => {
    const html = contentOf(plainFiles(buildSpec()), 'index.html');
    expect(html).toContain('<header class="site-header');
    expect(html).toContain('<main id="contenido">');
    expect(html).toContain('<footer class="site-footer');
    expect(html).toContain('<h1');
    expect(html).toContain('<link rel="stylesheet" href="styles.css">');
    expect(html).toContain('<meta name="viewport"');
  });

  it('emite la barra legal del pie con sus estilos', () => {
    const files = plainFiles(
      buildSpec((input) => {
        input.footer = {
          legal: [
            { label: 'Aviso legal', href: '#aviso' },
            { label: 'Privacidad', href: '#privacidad' },
          ],
        };
      }),
    );

    const html = contentOf(files, 'index.html');
    expect(html).toContain('<nav class="footer-legal" aria-label="Legal"');
    expect(html).toContain('>Aviso legal<');
    expect(html).toContain('href="#privacidad"');
    expect(contentOf(files, 'styles.css')).toContain('.footer-legal');
  });

  it('emite la comparativa de planes como tabla semántica', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: unknown[] }> }>;
        }>;
        sections[0]?.rows[0]?.columns[0]?.components.push({
          type: 'comparisonTable',
          id: 'c-comparativa',
          plans: [
            { name: 'Básico', price: '0 €' },
            { name: 'Pro', price: '19 €/mes', highlight: true },
          ],
          features: [
            { label: 'Proyectos', values: ['1', 'Ilimitados'] },
            { label: 'Exportación', values: ['✗', '✓'] },
          ],
        });
      }),
    );

    const html = contentOf(files, 'index.html');
    expect(html).toContain('<table class="compare">');
    expect(html).toContain('scope="row"');
    expect(html).toContain('compare-plan-name');
    expect(html).toContain('is-highlight');
    expect(html).toContain('is-yes');
    expect(contentOf(files, 'styles.css')).toContain('.compare');
  });

  it('emite la tarjeta inclinada y el antetítulo', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: unknown[] }> }>;
        }>;
        const components = sections[0]?.rows[0]?.columns[0]?.components;
        components?.push(
          { type: 'tiltCard', id: 'c-tilt', title: 'Tarjeta inclinada', text: 'Gira en 3D.' },
          { type: 'kicker', id: 'c-kicker', text: 'Novedades' },
        );
      }),
    );

    const html = contentOf(files, 'index.html');
    expect(html).toContain('class="card tilt-card"');
    expect(html).toContain('Tarjeta inclinada');
    expect(html).toContain('<span class="kicker kicker-primary">Novedades</span>');
    const css = contentOf(files, 'styles.css');
    expect(css).toContain('.tilt-card');
    expect(css).toContain('.kicker-primary');
  });

  it('emite el collage con sus piezas rotadas y sus slots', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: unknown[] }> }>;
        }>;
        sections[0]?.rows[0]?.columns[0]?.components.push({
          type: 'collage',
          id: 'c-collage',
          images: [
            { src: 'https://example.com/1.jpg', alt: 'Recorte 1', rotation: -6, depth: 0.8 },
            { src: 'https://example.com/2.jpg', alt: 'Recorte 2', rotation: 5, depth: 0.5 },
          ],
        });
      }),
    );

    const html = contentOf(files, 'index.html');
    expect(html).toContain('class="collage"');
    expect(html).toContain('collage-piece piece-1');
    expect(html).toContain('--rot:-6deg;--depth:0.8');
    expect(html).toContain('alt="Recorte 2"');
    expect(contentOf(files, 'styles.css')).toContain('.collage .piece-2');
  });

  it('emite la película con scroll (sticky + primer fotograma visible)', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: unknown[] }> }>;
        }>;
        sections[0]?.rows[0]?.columns[0]?.components.push({
          type: 'frameSequence',
          id: 'c-pelicula',
          frames: [
            { src: 'https://example.com/f1.jpg' },
            { src: 'https://example.com/f2.jpg' },
            { src: 'https://example.com/f3.jpg' },
          ],
          scrollLength: 5,
          label: 'Escena',
        });
      }),
    );

    const html = contentOf(files, 'index.html');
    expect(html).toContain('class="seq" style="height:500vh"');
    expect(html).toContain('class="seq-stage"');
    expect(html).toContain('seq-frame seq-current');
    expect(html).toContain('src="https://example.com/f2.jpg"');
    expect(html).toContain('<figcaption>Escena</figcaption>');
    const css = contentOf(files, 'styles.css');
    expect(css).toContain('.seq-stage { position: sticky;');
    expect(css).toContain('.seq-frame.seq-current { opacity: 1; }');
  });

  it('emite la espiral, la cinta, el retrato y la vista previa', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: unknown[] }> }>;
        }>;
        sections[0]?.rows[0]?.columns[0]?.components.push(
          {
            type: 'spiralGallery',
            id: 'c-espiral',
            images: [
              { src: 'https://example.com/s1.jpg', alt: 'Pieza1' },
              { src: 'https://example.com/s2.jpg', alt: 'Pieza2' },
              { src: 'https://example.com/s3.jpg', alt: 'Pieza3' },
            ],
          },
          {
            type: 'mediaRibbon',
            id: 'c-cinta',
            items: [
              { src: 'https://example.com/r1.jpg', alt: 'Cinta A' },
              { src: 'https://example.com/r2.mp4', video: true },
            ],
            speed: 2,
          },
          {
            type: 'particlePortrait',
            id: 'c-retrato',
            src: 'https://example.com/retrato.jpg',
            alt: 'Retrato',
          },
          {
            type: 'hoverPreview',
            id: 'c-preview',
            items: [
              { label: 'Proyecto uno', href: '#uno', image: 'https://example.com/p1.jpg' },
              { label: 'Proyecto dos', href: '#dos', image: 'https://example.com/p2.jpg' },
            ],
          },
        );
      }),
    );

    const html = contentOf(files, 'index.html');
    // Espiral: piezas posicionadas por CSS (sin JS).
    expect(html).toContain('class="spiral"');
    expect(html).toContain('spiral-piece');
    expect(html).toContain('--rot:');
    expect(html).toContain('alt="Pieza3"');
    // Cinta: pista duplicada con la duración de la velocidad.
    expect(html).toContain('class="ribbon" style="--ribbon-duration:14s"');
    expect(html).toContain('ribbon-track');
    expect(html).toContain('<video');
    // Retrato: sin JS, la imagen normal.
    expect(html).toContain('class="portrait"');
    expect(html).toContain('https://example.com/retrato.jpg');
    // Vista previa: miniaturas en línea por fila (fallback sin JS).
    expect(html).toContain('class="hover-preview"');
    expect(html).toContain('hp-thumb');
    expect(html).toContain('href="#dos"');

    const css = contentOf(files, 'styles.css');
    expect(css).toContain('.spiral { position: relative;');
    expect(css).toContain('@keyframes ribbon-scroll');
    expect(css).toContain('.hp-row {');
  });

  it('emite las reglas del estilo visual activo en styles.css', () => {
    const files = plainFiles(
      buildSpec((input) => {
        input.theme = { ...(input.theme as Record<string, unknown>), style: 'brutalist' };
      }),
    );
    const css = contentOf(files, 'styles.css');

    expect(css).toContain('Estilo visual: brutalista');
    expect(css).toContain('--shadow-lg: 10px 10px 0');
    expect(css).toContain('text-transform: uppercase');

    // Con estilo "clean" no se inyecta ninguna regla extra.
    const clean = contentOf(plainFiles(buildSpec()), 'styles.css');
    expect(clean).not.toContain('Estilo visual:');
  });

  it('emite la capa de iluminación fotográfica (body::before)', () => {
    const files = plainFiles(
      buildSpec((input) => {
        input.theme = { ...(input.theme as Record<string, unknown>), lighting: 'golden-hour' };
      }),
    );
    const css = contentOf(files, 'styles.css');

    expect(css).toContain('Iluminación: golden-hour');
    expect(css).toContain('body::before');
    expect(css).toContain('rgb(255 176 82 / 0.32)');

    // Sin iluminación (none) no se pinta ninguna capa.
    const plain = contentOf(plainFiles(buildSpec()), 'styles.css');
    expect(plain).not.toContain('body::before');
    expect(plain).not.toContain('Iluminación:');

    // Intensidad: la capa se emite con la opacidad pedida (espejo del slider).
    const dim = contentOf(
      plainFiles(
        buildSpec((input) => {
          input.theme = {
            ...(input.theme as Record<string, unknown>),
            lighting: 'golden-hour',
            lightingIntensity: 60,
          };
        }),
      ),
      'styles.css',
    );
    expect(dim).toContain('opacity: 0.6');
  });

  it('emite las reglas de varios presets de iluminación del catálogo', () => {
    const markers: Record<string, string> = {
      rembrandt: 'rgb(255 236 204 / 0.32)',
      'venetian-blinds': 'repeating-linear-gradient',
      'golden-hour': 'rgb(255 176 82 / 0.32)',
      'theatrical-light': 'rgb(255 60 90 / 0.32)',
      'neon-light': 'rgb(255 45 149 / 0.3)',
      chiaroscuro: 'rgb(255 240 210 / 0.4)',
    };

    for (const [lighting, marker] of Object.entries(markers)) {
      const css = contentOf(
        plainFiles(
          buildSpec((input) => {
            input.theme = { ...(input.theme as Record<string, unknown>), lighting };
          }),
        ),
        'styles.css',
      );
      expect(css, lighting).toContain(`Iluminación: ${lighting}`);
      expect(css, lighting).toContain(marker);
    }
  });

  it('emite data-hover en los enlaces del header y del footer', () => {
    // buildSpec clona exampleDesignSpec (header.itemAnimation = shine) + pages.
    const indexHtml = contentOf(plainFiles(buildSpec()), 'index.html');
    expect(indexHtml).toContain('data-hover="shine"');
    // Las variables de timing viajan junto al atributo.
    expect(indexHtml).toContain('--hover-duration');

    // Footer: sin itemAnimation → fallback por grupo (columnas: underline).
    expect(indexHtml).toContain('data-hover="underline"');
    // No se inyecta dos veces el atributo (withHover toca una sola etiqueta).
    expect(indexHtml).not.toContain('data-hover="shine" data-hover');
  });

  it('inyecta data-hover + vars en los componentes con animation.hover', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<{
          rows: Array<{ columns: Array<{ components: Array<Record<string, unknown>> }> }>;
        }>;
        // Solo los tipos con `animation` en el schema la conservan al parsear
        // (zod la striparía de tipos como badge).
        for (const row of sections[0]?.rows ?? []) {
          for (const column of row.columns) {
            const target = column.components.find((item) => item.type === 'heading');
            if (target) {
              target.animation = { hover: { type: 'glow', durationMs: 350, intensity: 0.8 } };
              break;
            }
          }
        }
      }),
    );
    const html = contentOf(files, 'index.html');

    expect(html).toContain('data-hover="glow"');
    expect(html).toContain('--hover-duration: 350ms');
    expect(html).toContain('--hover-intensity: 0.8');
  });

  it('los23 estilos nuevos pintan fondo (paridad global.scss ↔ HTML plano)', () => {
    const newStyles = [
      'minimalism',
      'maximalism',
      'futuristic',
      'vector-art',
      'collage-art',
      'pop-art',
      'clay',
      'pixel-art',
      'editorial',
      'surreal',
      'bohemian',
      'victorian',
      'graffiti',
      'aurora',
      'handwritten',
      'neon-punk',
      'ligne-claire',
      'graphic-noir',
      'superflat',
      'cartoon-modern',
      'constructivism',
      'caricature',
      'anime',
    ];

    for (const style of newStyles) {
      const css = contentOf(
        plainFiles(
          buildSpec((input) => {
            input.theme = { ...(input.theme as Record<string, unknown>), style };
          }),
        ),
        'styles.css',
      );
      expect(css, style).toContain('Fondo del estilo');
      expect(css, style).toContain('body { background-image:');
      // El fondo NO pisa el color de fondo de la base.
      expect(css, style).not.toMatch(/body \{ background: /);
    }
  });

  it('emite data-lighting en secciones y botones con luz propia', () => {
    const files = plainFiles(
      buildSpec((input) => {
        const sections = input.sections as Array<Record<string, unknown>>;
        if (sections[0]) sections[0].lighting = 'golden-hour';
        const header = input.header as Record<string, unknown> | undefined;
        if (header?.cta) header.cta = { ...(header.cta as object), lighting: 'neon-light' };
      }),
    );
    const html = contentOf(files, 'index.html');
    const css = contentOf(files, 'styles.css');

    // Sección y botón CTA llevan su propia luz…
    expect(html).toContain('data-lighting="golden-hour"');
    expect(html).toContain('data-lighting="neon-light"');
    // …y el CSS trae el mecanismo genérico (espejo de global.scss).
    expect(css).toContain("[data-lighting='golden-hour']::before { background:");
    expect(css).toContain('border-radius: inherit');
    expect(css).toContain('opacity: var(--lighting-opacity, 1);');

    // Sin luz por elemento no se emiten attrs (el default es none).
    const bare = contentOf(plainFiles(buildSpec()), 'index.html');
    expect(bare).not.toContain('data-lighting=');
  });

  it('reemite esquinas/sombras del usuario DESPUÉS del preset (HTML plano)', () => {
    const files = plainFiles(
      buildSpec((input) => {
        input.theme = {
          ...(input.theme as Record<string, unknown>),
          style: 'cyberpunk',
          radius: { sm: 6, md: 12, lg: 20, pill: 999 },
        };
      }),
    );
    const css = contentOf(files, 'styles.css');

    const presetAt = css.indexOf('Estilo visual: cyberpunk');
    const customAt = css.indexOf('Esquinas/sombras elegidas por el usuario');
    expect(presetAt).toBeGreaterThan(-1);
    expect(customAt).toBeGreaterThan(presetAt); // el ajuste del usuario gana por orden
    expect(css).toContain('--radius-md: 12px');

    // Sin personalizar: no se reemite nada (manda el preset).
    const clean = contentOf(plainFiles(buildSpec()), 'styles.css');
    expect(clean).not.toContain('Esquinas/sombras elegidas por el usuario');
  });

  it('emite las reglas de cada estilo del catálogo', () => {
    const markers: Record<string, string> = {
      vintage: 'sepia(0.25)',
      cyberpunk: 'text-shadow',
      brutalist: '--shadow-md: 6px 6px 0',
      y2k: '--radius-lg: 1.75rem',
      vaporwave: 'linear-gradient(180deg, var(--color-accent)',
      synthwave: 'font-style: italic',
      artdeco: 'text-underline-offset: 0.45em',
      swiss: 'text-wrap: balance',
      memphis: 'var(--color-secondary);',
      riso: 'feTurbulence',
      glitch: 'var(--color-error) 75%',
      gothic: 'font-variant: small-caps',
      glass: 'backdrop-filter: blur(10px)',
      aero: 'brightness(1.05)',
      webcore: "'Times New Roman', Times, serif",
      minimalism: '--shadow-md: 0 1px 3px',
      maximalism: '6px 6px 0 var(--color-secondary)',
      futuristic: 'clip-path: polygon',
      'vector-art': 'saturate(1.3) contrast(1.15)',
      'collage-art': 'rotate: -1.2deg',
      'pop-art': 'background-size: 10px 10px',
      clay: 'inset 0 -5px 0',
      'pixel-art': 'image-rendering: pixelated',
      editorial: 'border-bottom: 2px solid currentColor',
      surreal: 'hue-rotate(-18deg)',
      bohemian: '2px dashed',
      victorian: '4px double',
      graffiti: '6px 6px 0 color-mix',
      aurora: 'background-size: 220% auto',
      handwritten: 'Segoe Print',
      'neon-punk': '0 0 16px color-mix',
      'ligne-claire': 'border: 3px solid rgb(0 0 0 / 0.9); border-radius',
      'graphic-noir': 'border-left: 8px solid',
      superflat: '-webkit-text-stroke: 2px',
      'cartoon-modern': 'rotate: -1.5deg; text-shadow: 5px 5px 0 var(--color-secondary)',
      constructivism: 'border-left: 0.35em solid',
      caricature: 'border-radius: 1.5rem 0.6rem',
      anime: '-webkit-text-stroke: 1.5px',
    };

    for (const [style, marker] of Object.entries(markers)) {
      const files = plainFiles(
        buildSpec((input) => {
          input.theme = { ...(input.theme as Record<string, unknown>), style };
        }),
      );
      const css = contentOf(files, 'styles.css');
      expect(css, style).toContain(`Estilo visual: ${styleLabel(style)}`);
      expect(css, style).toContain(marker);
    }
  });

  it('el 404 enlaza de vuelta a la portada', () => {
    const files = plainFiles(buildSpec());
    const html = contentOf(files, '404.html');
    expect(html).toContain('href="index.html"');
    expect(html).toContain('Página no encontrada');
  });

  it('pinta los tokens del tema como variables CSS', () => {
    const css = contentOf(plainFiles(buildSpec()), 'styles.css');
    expect(css).toContain('--color-primary: #6C5CE7;');
    expect(css).toContain('--color-background: #0B0B10;');
    expect(css).toContain('--font-body:');
  });
});

/** Nombre exacto del comentario que identifica cada estilo en el CSS. */
function styleLabel(style: string): string {
  const labels: Record<string, string> = {
    vintage: 'vintage (los70)',
    cyberpunk: 'cyberpunk',
    brutalist: 'brutalista',
    y2k: 'Y2K',
    vaporwave: 'vaporwave',
    synthwave: 'synthwave',
    artdeco: 'Art Déco',
    swiss: 'Suizo',
    memphis: 'Memphis',
    riso: 'Risograph',
    glitch: 'glitch',
    gothic: 'gótico',
    glass: 'glass',
    aero: 'Frutiger Aero',
    webcore: 'web retro90s',
    minimalism: 'minimalismo',
    maximalism: 'maximalismo',
    futuristic: 'futurista',
    'vector-art': 'arte vectorial',
    'collage-art': 'collage',
    'pop-art': 'pop art',
    clay: 'clay',
    'pixel-art': 'pixel art',
    editorial: 'editorial',
    surreal: 'surreal',
    bohemian: 'bohemio',
    victorian: 'victoriano',
    graffiti: 'graffiti',
    aurora: 'aurora',
    handwritten: 'manuscrito',
    'neon-punk': 'neon punk',
    'ligne-claire': 'ligne claire',
    'graphic-noir': 'graphic noir',
    superflat: 'superflat',
    'cartoon-modern': 'cartoon modern',
    constructivism: 'constructivismo',
    caricature: 'caricatura',
    anime: 'anime',
  };
  return labels[style] ?? style;
}
