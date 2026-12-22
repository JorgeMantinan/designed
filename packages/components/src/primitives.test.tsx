import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import { Badge } from './primitives/Badge';
import { BodyText } from './primitives/BodyText';
import { Button } from './primitives/Button';
import { ButtonGroup } from './primitives/ButtonGroup';
import { ContactForm } from './primitives/ContactForm';
import { Countdown } from './primitives/Countdown';
import { Divider } from './primitives/Divider';
import { Heading, typewriterSlice } from './primitives/Heading';
import { Icon } from './icons';
import { Image } from './primitives/Image';
import { Kicker } from './primitives/Kicker';
import { MediaRibbon } from './primitives/MediaRibbon';
import { ParticlePortrait } from './cards/ParticlePortrait';
import { Spacer } from './primitives/Spacer';
import { Video, scrubProgress } from './primitives/Video';
import { DesignLangProvider } from './lang';
import { Header } from './header/Header';

describe('Button', () => {
  it('renderiza enlace, etiqueta y atributos por defecto', () => {
    const html = renderToStaticMarkup(<Button label="Empezar" />);

    expect(html).toContain('href="#"');
    expect(html).toContain('>Empezar<');
    expect(html).not.toContain('target=');
  });
  it('abre en nueva pestaña con rel seguro', () => {
    const html = renderToStaticMarkup(<Button label="Docs" href="https://example.com" newTab />);

    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('aplica el atributo data-hover para la animación', () => {
    const html = renderToStaticMarkup(
      <Button label="Glow" animation={{ hover: { type: 'glow', intensity: 0.8 } }} />,
    );

    expect(html).toContain('data-hover="glow"');
    expect(html).toContain('--hover-intensity:0.8');
  });

  it('omite data-hover cuando el hover es none', () => {
    const html = renderToStaticMarkup(
      <Button label="Quiet" animation={{ hover: { type: 'none' } }} />,
    );

    expect(html).not.toContain('data-hover');
  });

  it('renderiza el icono incorporado cuando se pide', () => {
    const html = renderToStaticMarkup(<Button label="Seguir" icon="arrow-right" />);

    expect(html).toContain('<svg');
    expect(html).toContain('M5 12h14');
  });
});

describe('ButtonGroup', () => {
  it('renderiza todos los botones en orden', () => {
    const html = renderToStaticMarkup(
      <ButtonGroup
        buttons={[
          { id: 'b1', label: 'Primario', href: '#a' },
          { id: 'b2', label: 'Secundario', href: '#b', variant: 'outline' },
        ]}
      />,
    );

    expect(html).toContain('Primario');
    expect(html).toContain('Secundario');
    expect(html.indexOf('Primario')).toBeLessThan(html.indexOf('Secundario'));
  });
});

describe('Badge', () => {
  it('renderiza la etiqueta', () => {
    expect(renderToStaticMarkup(<Badge label="Nuevo" />)).toContain('>Nuevo<');
  });
});

describe('Heading', () => {
  it('usa el tag HTML del nivel', () => {
    expect(renderToStaticMarkup(<Heading level={1} text="Título" />)).toContain('<h1');
    expect(renderToStaticMarkup(<Heading level={3} text="Sub" />)).toContain('<h3');
    expect(renderToStaticMarkup(<Heading text="Por defecto" />)).toContain('<h2');
  });

  it('respeta el nivel fuera de rango sin explotar', () => {
    expect(renderToStaticMarkup(<Heading level={99} text="Tope" />)).toContain('<h6');
    expect(renderToStaticMarkup(<Heading level={0} text="Suelo" />)).toContain('<h1');
  });

  it('aplica clases de entrada al animar', () => {
    const html = renderToStaticMarkup(
      <Heading text="Hola" animation={{ entrance: { type: 'slide-up' } }} />,
    );

    expect(html).toContain('dsg-reveal');
    expect(html).toContain('dsg-entrance--slide-up');
  });

  it('con la entrada typewriter el servidor manda el texto completo', () => {
    const html = renderToStaticMarkup(
      <Heading
        level={1}
        text="De la idea a la web"
        animation={{ entrance: { type: 'typewriter', trigger: 'load' } }}
      />,
    );

    expect(html).toContain('dsg-entrance--typewriter');
    expect(html).toContain('>De la idea a la web<');
    // El cursor es un marcador de JS (data-typing): nunca en el SSR.
    expect(html).not.toContain('data-typing');
  });

  it('typewriterSlice recorta el texto según el tiempo transcurrido', () => {
    expect(typewriterSlice('Hola mundo', 0, 1000)).toBe('');
    expect(typewriterSlice('Hola mundo', 250, 1000)).toBe('Ho');
    expect(typewriterSlice('Hola mundo', 500, 1000)).toBe('Hola ');
    expect(typewriterSlice('Hola mundo', 1000, 1000)).toBe('Hola mundo');
    // Más allá de la duración (o sin duración): texto entero.
    expect(typewriterSlice('Hola mundo', 1500, 1000)).toBe('Hola mundo');
    expect(typewriterSlice('Hola mundo', 10, 0)).toBe('Hola mundo');
  });
});

describe('BodyText', () => {
  it('limita el ancho cuando se indica', () => {
    const html = renderToStaticMarkup(<BodyText text="Párrafo" maxWidthPx={520} />);

    expect(html).toContain('max-width:520px');
  });
});

describe('Kicker', () => {
  it('renderiza el antetítulo con tono y alineación', () => {
    const html = renderToStaticMarkup(<Kicker text="Novedades" align="center" />);

    expect(html).toContain('>Novedades<');
    expect(html).toContain('primary');
    expect(html).toContain('center');
  });

  it('respeta el color personalizado por encima del tono', () => {
    const html = renderToStaticMarkup(<Kicker text="Aviso" tone="muted" color="#FF0000" />);

    expect(html).toContain('color:#FF0000');
    expect(html).toContain('muted');
  });
});

describe('MediaRibbon', () => {
  it('duplica los ítems para el bucle infinito y marca los vídeos', () => {
    const html = renderToStaticMarkup(
      <MediaRibbon
        items={[
          { src: 'https://example.com/a.jpg', alt: 'Foto A' },
          { src: 'https://example.com/b.mp4', video: true },
        ]}
      />,
    );

    expect((html.match(/<img/g) ?? []).length).toBe(2); // original + copia
    expect(html).toContain('<video');
    expect(html).toContain('muted');
    expect(html).toContain('autoPlay'); // React lo emite así en SSR
    // La copia no duplica el alt accesible.
    expect(html).toContain('alt="Foto A"');
    expect(html).toContain('alt=""');
    expect(html).toContain('--ribbon-duration');
  });

  it('la velocidad fija la duración del bucle', () => {
    const fast = renderToStaticMarkup(
      <MediaRibbon
        speed={2}
        items={[{ src: 'https://example.com/a.jpg' }, { src: 'https://example.com/b.jpg' }]}
      />,
    );
    const slow = renderToStaticMarkup(
      <MediaRibbon
        speed={0.5}
        items={[{ src: 'https://example.com/a.jpg' }, { src: 'https://example.com/b.jpg' }]}
      />,
    );

    expect(fast).toContain('--ribbon-duration:14s');
    expect(slow).toContain('--ribbon-duration:56s');
  });
});

describe('ParticlePortrait', () => {
  it('renderiza la imagen base como fallback (sin canvas en SSR)', () => {
    const html = renderToStaticMarkup(
      <ParticlePortrait src="https://example.com/retrato.jpg" alt="Retrato" />,
    );

    expect(html).toContain('src="https://example.com/retrato.jpg"');
    expect(html).toContain('alt="Retrato"');
    expect(html).toContain('<canvas');
    expect(html).not.toContain('imageHidden'); // la imagen se oculta solo con el canvas listo
  });
});

describe('Video', () => {
  it('renderiza el reproductor nativo con sus atributos', () => {
    const html = renderToStaticMarkup(
      <Video src="https://example.com/v.mp4" poster="https://example.com/p.jpg" label="Demo" />,
    );

    expect(html).toContain('src="https://example.com/v.mp4"');
    expect(html).toContain('poster="https://example.com/p.jpg"');
    expect(html).toContain('controls');
    expect(html).toContain('preload="metadata"');
    expect(html).toContain('>Demo</figcaption>');
    expect(html).not.toContain('data-scrub');
  });

  it('marca data-scrub cuando el scroll mueve el tiempo', () => {
    const html = renderToStaticMarkup(<Video src="https://example.com/v.mp4" scrub />);

    expect(html).toContain('data-scrub="true"');
  });

  it('scrubProgress mapea la posición del elemento al tiempo0-1', () => {
    const viewport = 800;
    const height = 400;

    expect(scrubProgress(viewport, height, viewport)).toBe(0); // por entrar
    expect(scrubProgress(1600, height, viewport)).toBe(0); // lejos por entrar
    expect(scrubProgress(viewport / 2, height, viewport)).toBeCloseTo(1 / 3);
    expect(scrubProgress(-height, height, viewport)).toBe(1); // ha salido
    expect(scrubProgress(-2000, height, viewport)).toBe(1); // muy fuera
    expect(scrubProgress(0, -10, 0)).toBe(0); // medidas inválidas
  });
});

describe('Image', () => {
  it('renderiza img con alt y ratio', () => {
    const html = renderToStaticMarkup(
      <Image src="https://example.com/foto.jpg" alt="Vista" ratio="16:9" />,
    );

    expect(html).toContain('src="https://example.com/foto.jpg"');
    expect(html).toContain('alt="Vista"');
    expect(html).toContain('aspect-ratio');
    expect(html).toContain('loading="lazy"');
  });

  it('renderiza la capa de sombreado con dirección e intensidad', () => {
    const html = renderToStaticMarkup(
      <Image
        src="https://example.com/f.jpg"
        overlay={{ direction: 'to-bottom-right', intensity: 0.7, color: '#0B0B10' }}
      />,
    );

    expect(html).toContain('dsg-overlay');
    expect(html).toContain('dsg-overlay--to-bottom-right');
    expect(html).toContain('--overlay-intensity:0.7');
    expect(html).toContain('--overlay-color:#0B0B10');
  });

  it('omite la capa de sombreado sin overlay', () => {
    const html = renderToStaticMarkup(<Image src="https://example.com/f.jpg" />);

    expect(html).not.toContain('dsg-overlay');
  });
});

describe('Divider / Spacer', () => {
  it('divider lleva el grosor indicado', () => {
    expect(renderToStaticMarkup(<Divider thicknessPx={3} />)).toContain('height:3px');
  });

  it('spacer expone data-size', () => {
    expect(renderToStaticMarkup(<Spacer size="xl" />)).toContain('data-size="xl"');
    expect(renderToStaticMarkup(<Spacer />)).toContain('data-size="md"');
  });
});

describe('Icon', () => {
  it('renderiza svg para iconos conocidos', () => {
    expect(renderToStaticMarkup(<Icon name="check" />)).toContain('<svg');
  });

  it('no renderiza nada con nombres desconocidos', () => {
    expect(renderToStaticMarkup(<Icon name="no-existe" />)).toBe('');
  });
});

describe('ContactForm', () => {
  it('renderiza los tres campos con validación nativa y el botón', () => {
    const html = renderToStaticMarkup(<ContactForm />);

    expect(html).toContain('<form');
    expect(html).toContain('type="text"');
    expect(html).toContain('type="email"');
    expect(html).toContain('<textarea');
    expect(html).toContain('required');
    expect(html).toContain('>Enviar mensaje<');
    // Sin enviar: todavía no aparece la confirmación.
    expect(html).not.toContain('role="status"');
  });

  it('respeta los textos personalizados', () => {
    const html = renderToStaticMarkup(
      <ContactForm
        namePlaceholder="Nombre"
        emailPlaceholder="Email"
        messagePlaceholder="Mensaje"
        buttonText="Reservar"
        successMessage="¡Recibido!"
      />,
    );

    expect(html).toContain('Reservar');
    expect(html).toContain('placeholder="Nombre"');
    expect(html).toContain('placeholder="Email"');
    expect(html).toContain('placeholder="Mensaje"');
    expect(html).not.toContain('¡Recibido!');
  });
});

describe('Countdown', () => {
  it('renderiza el reloj con las cuatro unidades para una fecha futura', () => {
    const target = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
    const html = renderToStaticMarkup(<Countdown target={target} label="Quedan" />);

    expect(html).toContain('role="timer"');
    expect(html).toContain('Quedan');
    expect(html).toContain('Días');
    expect(html).toContain('Horas');
    expect(html).toContain('Min');
    expect(html).toContain('Seg');
    expect(html).not.toContain('role="status"');
  });

  it('muestra el texto de expiración con fechas pasadas o inválidas', () => {
    const past = renderToStaticMarkup(<Countdown target="2020-01-01T00:00" expiredText="Fin" />);
    expect(past).toContain('role="status"');
    expect(past).toContain('Fin');

    const invalid = renderToStaticMarkup(<Countdown target="mañana sin hora" />);
    expect(invalid).toContain('¡Ha terminado!');
  });
});

describe('i18n (meta.lang)', () => {
  it('con lang="en" el reloj usa unidades y expiración en inglés', () => {
    const target = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
    const html = renderToStaticMarkup(
      <DesignLangProvider lang="en">
        <Countdown target={target} />
      </DesignLangProvider>,
    );

    expect(html).toContain('Days');
    expect(html).toContain('Hours');
    expect(html).not.toContain('Días');

    const expired = renderToStaticMarkup(
      <DesignLangProvider lang="en">
        <Countdown target="2020-01-01T00:00" />
      </DesignLangProvider>,
    );
    expect(expired).toContain('It&#x27;s over!');
  });

  it('con lang="en" el menú hamburguesa se etiqueta en inglés', () => {
    const header = renderToStaticMarkup(
      <DesignLangProvider lang="en">
        <Header
          layout="top"
          sidebarPosition="left"
          sticky
          transparentOnTop
          brand={{ name: 'Delta', href: '/' }}
          items={[{ id: 'nav', label: 'Home', href: '/', children: [] }]}
          mobileMenu="hamburger-overlay"
        />
      </DesignLangProvider>,
    );
    expect(header).toContain('aria-label="Open menu"');
    expect(header).toContain('aria-label="Main"');
    expect(header).not.toContain('Abrir menú');
  });

  it('por defecto (sin provider) todo queda en español', () => {
    const html = renderToStaticMarkup(<Countdown target="2020-01-01T00:00" />);
    expect(html).toContain('¡Ha terminado!');
  });
});
